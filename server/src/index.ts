import { createApp } from "./app.ts";
import { connect } from "./db.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy server/.env.example to server/.env`);
  return value;
}

const mongodbUri = requireEnv("MONGODB_URI");
const jwtSecret = requireEnv("JWT_SECRET");
const port = Number(requireEnv("PORT"));

const collections = await connect(mongodbUri);
createApp(collections, jwtSecret).listen(port, (error) => {
  if (error) throw error;
  console.log(`API on http://localhost:${port}`);
});
