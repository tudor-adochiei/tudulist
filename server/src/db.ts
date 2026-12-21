import { MongoClient, MongoServerError, type Collection } from "mongodb";
import type { Permission, Task } from "../../shared/types.ts";

export interface TaskDocument extends Omit<Task, "id"> {
  _id: string;
}

export interface UserDocument {
  _id: string;
  email: string;
  passwordHash: string;
}

export interface ShareDocument {
  _id: string;
  ownerId: string;
  guestId: string;
  permission: Permission;
}

export interface Collections {
  users: Collection<UserDocument>;
  tasks: Collection<TaskDocument>;
  shares: Collection<ShareDocument>;
}

const DUPLICATE_KEY = 11000;

export async function connect(uri: string): Promise<Collections> {
  const client = await new MongoClient(uri).connect();
  const db = client.db();
  const collections: Collections = {
    users: db.collection<UserDocument>("users"),
    tasks: db.collection<TaskDocument>("tasks"),
    shares: db.collection<ShareDocument>("shares"),
  };
  await createIndexes(collections);
  return collections;
}

async function createIndexes({ users, tasks, shares }: Collections): Promise<void> {
  await users.createIndex({ email: 1 }, { unique: true });
  await tasks.createIndex({ ownerId: 1, position: 1 });
  await shares.createIndex({ ownerId: 1, guestId: 1 }, { unique: true });
  await shares.createIndex({ guestId: 1 });
}

export function isDuplicateKey(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === DUPLICATE_KEY;
}
