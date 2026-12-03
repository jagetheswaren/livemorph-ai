import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { connectDatabase, isMongoConnected } from "./config/database.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import directorRoutes from "./routes/directorRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import remixRoutes from "./routes/remixRoutes.js";
import garmentRoutes from "./routes/garmentRoutes.js";
import mirrorRoutes from "./routes/mirrorRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import tryonRoutes from "./routes/tryonRoutes.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  })
);
app.use(cookieParser());
app.use("/api/jobs", jobRoutes);
app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    decartConfigured: Boolean(env.decartApiKey),
    falConfigured: Boolean(env.falKey),
    replicateConfigured: Boolean(env.replicateToken),
    hfConfigured: Boolean(env.hfToken),
    llmConfigured: Boolean(env.openAiApiKey),
    mongoConnected: isMongoConnected(),
    dailyBudgetSeconds: env.dailyBudgetSeconds,
    maxSessionSeconds: env.maxSessionSeconds,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/session", sessionRoutes);
app.use("/api/director", directorRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/remixes", remixRoutes);
app.use("/api/garments", garmentRoutes);
app.use("/api/mirror", mirrorRoutes);
app.use("/api/tryon", tryonRoutes);

app.use(errorHandler);

async function bootstrap() {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`[server] LiveMorph AI listening on http://localhost:${env.port}`);
  });
}

void bootstrap();
