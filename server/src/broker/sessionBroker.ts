import { createDecartClient, isRealtimeModel } from "@decartai/sdk";
import { env } from "../config/env.js";
import { getSecondsUsedToday, reserveSeconds } from "../models/Usage.js";

const ALLOWED_REALTIME_MODELS = [
  "lucy-2.6",
  "lucy-2.5",
  "lucy-restyle-2",
  "lucy-vton-3.6",
  "lucy-latest",
  "lucy-restyle-latest",
  "lucy-vton-latest",
];

export interface BrokerGrant {
  token: string;
  allowedSeconds: number;
  expiresAt: number;
  modelId: string;
  usedTodaySeconds: number;
  dailyBudgetSeconds: number;
}

export async function issueRealtimeSession(params: {
  userId: string;
  modelId: string;
  requestedSeconds: number;
}): Promise<BrokerGrant> {
  if (!env.decartApiKey) {
    const err = new Error(
      "DECART_API_KEY is not configured on the server. Add it to server/.env or use Preview Mode (WebGL Shader)."
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const allowedSeconds = Math.max(
    10,
    Math.min(params.requestedSeconds, env.maxSessionSeconds)
  );

  const usedToday = await getSecondsUsedToday(params.userId);
  if (usedToday + allowedSeconds > env.dailyBudgetSeconds) {
    const err = new Error(
      `Daily live-session budget reached (${usedToday}/${env.dailyBudgetSeconds}s used today).`
    ) as Error & { status?: number };
    err.status = 429;
    throw err;
  }

  const normalizedModel = isRealtimeModel(params.modelId)
    ? params.modelId
    : "lucy-2.6";

  const decart = createDecartClient({
    apiKey: env.decartApiKey,
  });

  const tokenResp = await decart.tokens.create({
    expiresIn: Math.min(3600, allowedSeconds + 30),
    allowedModels: ALLOWED_REALTIME_MODELS,
    allowedOrigins: [env.clientOrigin],
    constraints: {
      realtime: {
        maxSessionDuration: allowedSeconds,
      },
    },
  });

  const updatedUsed = await reserveSeconds(params.userId, allowedSeconds);

  return {
    token: tokenResp.apiKey,
    allowedSeconds,
    expiresAt: Date.now() + allowedSeconds * 1000,
    modelId: normalizedModel,
    usedTodaySeconds: updatedUsed,
    dailyBudgetSeconds: env.dailyBudgetSeconds,
  };
}
