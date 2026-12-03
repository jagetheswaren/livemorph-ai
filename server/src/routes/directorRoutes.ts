import { Router } from "express";
import { DirectorRequestSchema, EnhancePromptRequestSchema } from "@livemorph/shared";
import { enhanceSinglePrompt, generateDirectorPlan } from "../director/director.js";
import { directorLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

router.post(
  "/",
  directorLimiter,
  validateBody(DirectorRequestSchema),
  async (req, res, next) => {
    try {
      const plan = await generateDirectorPlan(req.body.idea, req.body.currentModel);
      res.json(plan);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/enhance",
  directorLimiter,
  validateBody(EnhancePromptRequestSchema),
  async (req, res, next) => {
    try {
      const result = await enhanceSinglePrompt(req.body.prompt, req.body.kind);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
