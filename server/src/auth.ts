import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { Router, type RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Collection } from "mongodb";
import type { Session } from "../../shared/types.ts";
import { isDuplicateKey, type UserDocument } from "./db.ts";
import { HttpError, parseLogin, parseRegistration, type Credentials } from "./validation.ts";

const BCRYPT_ROUNDS = 12;
const TOKEN_LIFETIME = "30d";
/** One secret key signs and checks. A quantum computer breaks RSA and elliptic curves, not this. */
const TOKEN_ALGORITHM = "HS256";

export function authRouter(users: Collection<UserDocument>, jwtSecret: string): Router {
  const router = Router();

  router.post("/register", async (req, res) => {
    const user = await createUser(users, parseRegistration(req.body));
    res.status(201).json(createSession(user, jwtSecret));
  });

  router.post("/login", async (req, res) => {
    const user = await checkCredentials(users, parseLogin(req.body));
    res.json(createSession(user, jwtSecret));
  });

  return router;
}

export function requireUser(jwtSecret: string): RequestHandler {
  return (req, res, next) => {
    res.locals.userId = readUserId(req.get("Authorization"), jwtSecret);
    next();
  };
}

async function createUser(
  users: Collection<UserDocument>,
  { email, password }: Credentials,
): Promise<UserDocument> {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user: UserDocument = { _id: randomUUID(), email, passwordHash };
  try {
    await users.insertOne(user);
  } catch (error) {
    if (isDuplicateKey(error)) throw new HttpError(409, "This email already has an account");
    throw error;
  }
  return user;
}

async function checkCredentials(
  users: Collection<UserDocument>,
  { email, password }: Credentials,
): Promise<UserDocument> {
  const user = await users.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  return user;
}

function createSession(user: UserDocument, jwtSecret: string): Session {
  const token = jwt.sign({}, jwtSecret, { algorithm: TOKEN_ALGORITHM, subject: user._id, expiresIn: TOKEN_LIFETIME });
  return { token, user: { id: user._id, email: user.email } };
}

function readUserId(authorization: string | undefined, jwtSecret: string): string {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw new HttpError(401, "Log in first");
  const userId = verifyToken(token, jwtSecret).sub;
  if (!userId) throw new HttpError(401, "Log in again");
  return userId;
}

function verifyToken(token: string, jwtSecret: string): JwtPayload {
  try {
    return jwt.verify(token, jwtSecret, { algorithms: [TOKEN_ALGORITHM] }) as JwtPayload;
  } catch {
    throw new HttpError(401, "Your session has ended. Log in again");
  }
}
