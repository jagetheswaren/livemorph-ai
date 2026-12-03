import crypto from "node:crypto";
import { Router } from "express";
import { CreateGarmentSchema, type GarmentItem } from "@livemorph/shared";
import { optionalAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

interface StoredGarment extends GarmentItem {
  userId?: string;
}

const customGarments: StoredGarment[] = [];

router.get("/", optionalAuth, (req, res) => {
  const items = req.user
    ? customGarments.filter((g) => !g.userId || g.userId === req.user!.id)
    : customGarments.filter((g) => !g.userId);
  res.json({ garments: items });
});

router.post(
  "/",
  optionalAuth,
  validateBody(CreateGarmentSchema),
  (req, res) => {
    const dataUrl = String(req.body.imageDataUrl || "");
    if (!dataUrl.startsWith("data:image/")) {
      res.status(400).json({ message: "Garment image must be a valid image data URL." });
      return;
    }
    if (dataUrl.length > 7_500_000) {
      res.status(413).json({ message: "Garment image exceeds 5 MB limit." });
      return;
    }

    const item: StoredGarment = {
      ...req.body,
      id: req.body.id || `garment-${crypto.randomUUID()}`,
      userId: req.user?.id,
      isCustom: true,
    };

    customGarments.unshift(item);
    res.status(201).json({ garment: item });
  }
);

router.delete("/:id", optionalAuth, (req, res) => {
  const idx = customGarments.findIndex(
    (g) => g.id === req.params.id && (!g.userId || g.userId === req.user?.id)
  );
  if (idx !== -1) {
    customGarments.splice(idx, 1);
  }
  res.json({ ok: true });
});

export default router;
