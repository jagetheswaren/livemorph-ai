import express, { Router } from "express";
import { createDecartClient, models } from "@decartai/sdk";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { sessionLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const SubmitJobSchema = z.object({
  prompt: z.string().min(2).max(300),
  modelId: z.string().max(64).default("lucy-latest"),
  videoDataUrl: z.string().min(30),
  mimeType: z.string().max(64).default("video/mp4"),
});

router.use(express.json({ limit: "48mb" }));

router.post(
  "/",
  requireAuth,
  sessionLimiter,
  validateBody(SubmitJobSchema),
  async (req, res, next) => {
    try {
      if (!env.decartApiKey) {
        res.status(503).json({
          message: "DECART_API_KEY is required on the server to process batch video jobs.",
        });
        return;
      }

      const dataUrl: string = req.body.videoDataUrl;
      const commaIdx = dataUrl.indexOf(",");
      if (!dataUrl.startsWith("data:video/") || commaIdx === -1) {
        res.status(400).json({ message: "Expected a valid video file data URL." });
        return;
      }

      const buffer = Buffer.from(dataUrl.slice(commaIdx + 1), "base64");
      if (buffer.byteLength > 35 * 1024 * 1024) {
        res.status(413).json({ message: "Video file exceeds 35 MB limit." });
        return;
      }

      const blob = new Blob([buffer], { type: req.body.mimeType });
      const client = createDecartClient({ apiKey: env.decartApiKey });
      const submitted = await client.queue.submit({
        model: models.video("lucy-latest"),
        prompt: req.body.prompt,
        data: blob,
      });

      res.status(202).json(submitted);
    } catch (err) {
      next(err);
    }
  }
);

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!env.decartApiKey) {
      res.status(503).json({ message: "DECART_API_KEY is not configured." });
      return;
    }
    const client = createDecartClient({ apiKey: env.decartApiKey });
    const status = await client.queue.status(String(req.params.id));
    res.json(status);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/result", requireAuth, async (req, res, next) => {
  try {
    if (!env.decartApiKey) {
      res.status(503).json({ message: "DECART_API_KEY is not configured." });
      return;
    }
    const client = createDecartClient({ apiKey: env.decartApiKey });
    const resultBlob = await client.queue.result(String(req.params.id));
    const arrBuf = await resultBlob.arrayBuffer();
    res.setHeader("Content-Type", resultBlob.type || "video/mp4");
    res.send(Buffer.from(arrBuf));
  } catch (err) {
    next(err);
  }
});

export default router;
