import { Router } from "express";
import { SessionRequestSchema } from "@livemorph/shared";
import { issueRealtimeSession } from "../broker/sessionBroker.js";
import { requireAuth } from "../middleware/auth.js";
import { sessionLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  sessionLimiter,
  validateBody(SessionRequestSchema),
  async (req, res, next) => {
    try {
      const grant = await issueRealtimeSession({
        userId: req.user!.id,
        modelId: req.body.modelId,
        requestedSeconds: req.body.requestedSeconds,
      });
      res.json(grant);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
