import crypto from "node:crypto";
import type { MorphStack } from "@livemorph/shared";

export interface MemoryUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export interface MemoryProject {
  id: string;
  userId?: string;
  title: string;
  stack: MorphStack;
  providerUsed: "decart" | "mediapipe-fit" | "local-shader";
  durationSeconds: number;
  notes?: string;
  createdAt: string;
}

export interface MemoryRemix {
  id: string;
  userId?: string;
  stack: MorphStack;
  tags: string[];
  createdAt: string;
}

export const memoryStore = {
  users: new Map<string, MemoryUser>(),
  projects: [] as MemoryProject[],
  remixes: [] as MemoryRemix[],
  dailyUsage: new Map<string, number>(), // key: `${userId}:${YYYY-MM-DD}`
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
