import mongoose from "mongoose";
import { env } from "./env.js";

let mongoConnected = false;

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<boolean> {
  if (!env.mongoUri) {
    console.log("[db] MONGO_URI not set — running with in-memory project & remix store.");
    return false;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 2500,
    });
    mongoConnected = true;
    console.log("[db] Connected to MongoDB");
    return true;
  } catch (err) {
    mongoConnected = false;
    console.warn(
      "[db] MongoDB unavailable — continuing with in-memory store:",
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
