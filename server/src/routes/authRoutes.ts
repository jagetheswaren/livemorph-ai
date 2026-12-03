import crypto from "node:crypto";
import { Router } from "express";
import { AuthCredentialsSchema } from "@livemorph/shared";
import { isMongoConnected } from "../config/database.js";
import {
  clearAuthCookie,
  optionalAuth,
  signAuthCookie,
} from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { UserModel } from "../models/User.js";
import {
  hashPassword,
  memoryStore,
  verifyPassword,
} from "../store/memoryStore.js";

const router = Router();

router.get("/me", optionalAuth, (req, res) => {
  res.json({ user: req.user ?? null });
});

router.post(
  "/register",
  authLimiter,
  validateBody(AuthCredentialsSchema),
  async (req, res, next) => {
    try {
      const { email, password, name } = req.body;
      const cleanEmail = email.toLowerCase().trim();
      const displayName = name?.trim() || cleanEmail.split("@")[0];

      if (isMongoConnected()) {
        const existing = await UserModel.findOne({ email: cleanEmail });
        if (existing) {
          res.status(409).json({ message: "An account with this email already exists." });
          return;
        }
        const created = await UserModel.create({
          email: cleanEmail,
          name: displayName,
          passwordHash: hashPassword(password),
        });
        const payload = {
          id: String(created._id),
          email: created.email,
          name: created.name,
        };
        signAuthCookie(res, payload);
        res.status(201).json({ user: payload });
        return;
      }

      if (memoryStore.users.has(cleanEmail)) {
        res.status(409).json({ message: "An account with this email already exists." });
        return;
      }

      const memUser = {
        id: crypto.randomUUID(),
        email: cleanEmail,
        name: displayName,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      memoryStore.users.set(cleanEmail, memUser);
      const payload = { id: memUser.id, email: memUser.email, name: memUser.name };
      signAuthCookie(res, payload);
      res.status(201).json({ user: payload });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/login",
  authLimiter,
  validateBody(AuthCredentialsSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const cleanEmail = email.toLowerCase().trim();

      if (isMongoConnected()) {
        const doc = await UserModel.findOne({ email: cleanEmail });
        if (!doc || !verifyPassword(password, doc.passwordHash)) {
          res.status(401).json({ message: "Invalid email or password." });
          return;
        }
        const payload = { id: String(doc._id), email: doc.email, name: doc.name };
        signAuthCookie(res, payload);
        res.json({ user: payload });
        return;
      }

      const memUser = memoryStore.users.get(cleanEmail);
      if (!memUser || !verifyPassword(password, memUser.passwordHash)) {
        res.status(401).json({ message: "Invalid email or password." });
        return;
      }
      const payload = { id: memUser.id, email: memUser.email, name: memUser.name };
      signAuthCookie(res, payload);
      res.json({ user: payload });
    } catch (err) {
      next(err);
    }
  }
);

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

export default router;
