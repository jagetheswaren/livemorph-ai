import crypto from "node:crypto";
import { Router } from "express";
import { SaveRemixSchema } from "@livemorph/shared";
import { isMongoConnected } from "../config/database.js";
import { optionalAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { RemixModel } from "../models/Remix.js";
import { memoryStore } from "../store/memoryStore.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    if (isMongoConnected()) {
      const docs = await RemixModel.find({}).sort({ createdAt: -1 }).limit(40).lean();
      res.json({
        remixes: docs.map((d) => ({
          id: String(d._id),
          stack: d.stack,
          tags: d.tags,
          createdAt: d.createdAt,
        })),
      });
      return;
    }

    res.json({ remixes: memoryStore.remixes });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/",
  optionalAuth,
  validateBody(SaveRemixSchema),
  async (req, res, next) => {
    try {
      if (isMongoConnected()) {
        const doc = await RemixModel.create({
          userId: req.user?.id,
          ...req.body,
        });
        res.status(201).json({
          remix: {
            id: String(doc._id),
            stack: doc.stack,
            tags: doc.tags,
            createdAt: doc.createdAt,
          },
        });
        return;
      }

      const item = {
        id: crypto.randomUUID(),
        userId: req.user?.id,
        ...req.body,
        createdAt: new Date().toISOString(),
      };
      memoryStore.remixes.unshift(item);
      res.status(201).json({ remix: item });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
