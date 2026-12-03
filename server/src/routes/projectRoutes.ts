import crypto from "node:crypto";
import { Router } from "express";
import { SaveProjectSchema } from "@livemorph/shared";
import { isMongoConnected } from "../config/database.js";
import { optionalAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { ProjectModel } from "../models/Project.js";
import { memoryStore } from "../store/memoryStore.js";

const router = Router();

router.get("/", optionalAuth, async (req, res, next) => {
  try {
    if (isMongoConnected()) {
      const filter = req.user ? { userId: req.user.id } : {};
      const docs = await ProjectModel.find(filter).sort({ createdAt: -1 }).limit(40).lean();
      res.json({
        projects: docs.map((d) => ({
          id: String(d._id),
          title: d.title,
          stack: d.stack,
          providerUsed: d.providerUsed,
          durationSeconds: d.durationSeconds,
          notes: d.notes,
          createdAt: d.createdAt,
        })),
      });
      return;
    }

    const items = req.user
      ? memoryStore.projects.filter((p) => !p.userId || p.userId === req.user!.id)
      : memoryStore.projects;
    res.json({ projects: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/",
  optionalAuth,
  validateBody(SaveProjectSchema),
  async (req, res, next) => {
    try {
      if (isMongoConnected()) {
        const doc = await ProjectModel.create({
          userId: req.user?.id,
          ...req.body,
        });
        res.status(201).json({
          project: {
            id: String(doc._id),
            title: doc.title,
            stack: doc.stack,
            providerUsed: doc.providerUsed,
            durationSeconds: doc.durationSeconds,
            notes: doc.notes,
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
      memoryStore.projects.unshift(item);
      res.status(201).json({ project: item });
    } catch (err) {
      next(err);
    }
  }
);

router.delete("/:id", optionalAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (isMongoConnected()) {
      const filter = req.user ? { _id: id, userId: req.user.id } : { _id: id };
      await ProjectModel.deleteOne(filter);
      res.json({ ok: true });
      return;
    }

    memoryStore.projects = memoryStore.projects.filter((p) => p.id !== id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
