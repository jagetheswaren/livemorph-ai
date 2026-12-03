import mongoose, { Schema } from "mongoose";
import { isMongoConnected } from "../config/database.js";
import { memoryStore } from "../store/memoryStore.js";

const UsageSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    secondsReserved: { type: Number, default: 0 },
  },
  { timestamps: true }
);

UsageSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

const UsageModel = mongoose.models.Usage ?? mongoose.model("Usage", UsageSchema);

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getSecondsUsedToday(userId: string): Promise<number> {
  const dateKey = todayKey();
  if (!isMongoConnected()) {
    return memoryStore.dailyUsage.get(`${userId}:${dateKey}`) ?? 0;
  }
  const doc = await UsageModel.findOne({ userId, dateKey }).lean<{ secondsReserved: number }>();
  return doc?.secondsReserved ?? 0;
}

export async function reserveSeconds(userId: string, seconds: number): Promise<number> {
  const dateKey = todayKey();
  if (!isMongoConnected()) {
    const k = `${userId}:${dateKey}`;
    const next = (memoryStore.dailyUsage.get(k) ?? 0) + seconds;
    memoryStore.dailyUsage.set(k, next);
    return next;
  }
  const doc = await UsageModel.findOneAndUpdate(
    { userId, dateKey },
    { $inc: { secondsReserved: seconds } },
    { upsert: true, new: true }
  ).lean<{ secondsReserved: number }>();
  return doc?.secondsReserved ?? seconds;
}
