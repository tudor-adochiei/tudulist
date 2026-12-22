import { createApp } from "./app.ts";
import { connect } from "./db.ts";

/** 256 random bits in base64. A quantum computer halves the strength of a key, and 128 bits still hold. */
const SECRET_MIN_LENGTH = 43;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy server/.env.example to server/.env`);
  return value;
}

function requireSecret(name: string): string {
  const value = requireEnv(name);
  if (value.length < SECRET_MIN_LENGTH) throw new Error(`${name} is too short. README.md has a command that makes one`);
  return value;
}

const mongodbUri = requireEnv("MONGODB_URI");
const jwtSecret = requireSecret("JWT_SECRET");
const port = Number(requireEnv("PORT"));

const collections = await connect(mongodbUri);
createApp(collections, jwtSecret).listen(port, (error) => {
  if (error) throw error;
  console.log(`API on http://localhost:${port}`);
});
