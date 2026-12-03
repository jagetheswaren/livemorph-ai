import "dotenv/config";

export const env = {
  port: Number(process.env.PORT ?? 5001),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  mongoUri: process.env.MONGO_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "dev-livemorph-secret-change-in-production",
  decartApiKey: (process.env.DECART_API_KEY ?? "").trim(),
  falKey: (process.env.FAL_KEY ?? "").trim(),
  replicateToken: (process.env.REPLICATE_API_TOKEN ?? "").trim(),
  hfToken: (process.env.HF_TOKEN ?? "").trim(),
  openAiApiKey: (process.env.OPENAI_API_KEY ?? "").trim(),
  openAiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  maxSessionSeconds: Number(process.env.MAX_SESSION_SECONDS ?? 120),
  dailyBudgetSeconds: Number(process.env.DAILY_BUDGET_SECONDS ?? 600),
  isProduction: process.env.NODE_ENV === "production",
};
