import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { Collection } from "mongodb";
import type { Permission, Share, Shares, User } from "../../shared/types.ts";
import type { Collections, ShareDocument, UserDocument } from "./db.ts";
import { HttpError, parseShareRequest } from "./validation.ts";

export function sharesRouter({ users, shares }: Collections): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const userId: string = res.locals.userId;
    const granted = await shares.find({ ownerId: userId }).toArray();
    const received = await shares.find({ guestId: userId }).toArray();
    const answer: Shares = {
      granted: await toShares(users, granted),
      received: await toShares(users, received),
    };
    res.json(answer);
  });

  router.post("/", async (req, res) => {
    const { email, permission } = parseShareRequest(req.body);
    const guestId = await findGuestId(users, email, res.locals.userId);
    const share = await saveShare(shares, res.locals.userId, guestId, permission);
    res.status(201).json(await toShare(users, share));
  });

  router.delete("/:id", async (req, res) => {
    const share = await shares.findOne({ _id: req.params.id });
    if (!share) throw new HttpError(404, "This share does not exist");
    if (share.ownerId !== res.locals.userId) {
      throw new HttpError(403, "Only the owner of the list can stop sharing it");
    }
    await shares.deleteOne({ _id: share._id });
    res.status(204).end();
  });

  return router;
}

export async function requirePermission(
  shares: Collection<ShareDocument>,
  userId: string,
  ownerId: string,
  needed: Permission,
): Promise<void> {
  if (userId === ownerId) return;
  const share = await shares.findOne({ ownerId, guestId: userId });
  if (share?.permission !== "edit" && share?.permission !== needed) {
    throw new HttpError(403, `You do not have permission to ${needed} this list`);
  }
}

async function findGuestId(
  users: Collection<UserDocument>,
  email: string,
  ownerId: string,
): Promise<string> {
  const guest = await users.findOne({ email });
  if (!guest) throw new HttpError(404, "Nobody has an account with this email");
  if (guest._id === ownerId) throw new HttpError(400, "You cannot share your list with yourself");
  return guest._id;
}

async function saveShare(
  shares: Collection<ShareDocument>,
  ownerId: string,
  guestId: string,
  permission: Permission,
): Promise<ShareDocument> {
  const share = await shares.findOneAndUpdate(
    { ownerId, guestId },
    { $set: { permission }, $setOnInsert: { _id: randomUUID() } },
    { upsert: true, returnDocument: "after" },
  );
  if (!share) throw new Error("MongoDB did not return the saved share");
  return share;
}

function toShares(users: Collection<UserDocument>, documents: ShareDocument[]): Promise<Share[]> {
  return Promise.all(documents.map((document) => toShare(users, document)));
}

async function toShare(users: Collection<UserDocument>, document: ShareDocument): Promise<Share> {
  return {
    id: document._id,
    owner: await findUser(users, document.ownerId),
    guest: await findUser(users, document.guestId),
    permission: document.permission,
  };
}

async function findUser(users: Collection<UserDocument>, id: string): Promise<User> {
  const user = await users.findOne({ _id: id });
  if (!user) throw new Error(`User ${id} does not exist`);
  return { id: user._id, email: user.email };
}
