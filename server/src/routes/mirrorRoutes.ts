import crypto from "node:crypto";
import { Router, type Response } from "express";
import { z } from "zod";
import { directorLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

interface MirrorSessionEntry {
  code: string;
  expiresAt: number;
  clients: Set<Response>;
}

const mirrorSessions = new Map<string, MirrorSessionEntry>();

const CommandSchema = z.object({
  type: z.enum(["select-preset", "select-garment", "set-mode"]),
  payloadId: z.string().min(1).max(100),
});

function purgeExpired() {
  const now = Date.now();
  for (const [code, entry] of mirrorSessions.entries()) {
    if (entry.expiresAt < now) {
      entry.clients.forEach((res) => res.end());
      mirrorSessions.delete(code);
    }
  }
}

router.post("/create", (_req, res) => {
  purgeExpired();
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  mirrorSessions.set(code, { code, expiresAt, clients: new Set() });
  res.status(201).json({ code, expiresAt });
});

router.get("/:code/events", (req, res) => {
  purgeExpired();
  const entry = mirrorSessions.get(String(req.params.code));
  if (!entry) {
    res.status(404).json({ message: "Mirror pairing code expired or not found." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  res.write(`data: ${JSON.stringify({ type: "connected", code: entry.code })}\n\n`);
  entry.clients.add(res);

  req.on("close", () => {
    entry.clients.delete(res);
  });
});

router.post(
  "/:code/command",
  directorLimiter,
  validateBody(CommandSchema),
  (req, res) => {
    purgeExpired();
    const entry = mirrorSessions.get(String(req.params.code));
    if (!entry) {
      res.status(404).json({ message: "Invalid or expired pairing code." });
      return;
    }

    const eventPayload = JSON.stringify({
      type: req.body.type,
      payloadId: req.body.payloadId,
      sentAt: Date.now(),
    });

    for (const client of entry.clients) {
      client.write(`data: ${eventPayload}\n\n`);
    }

    res.json({ ok: true, deliveredTo: entry.clients.size });
  }
);

export default router;
