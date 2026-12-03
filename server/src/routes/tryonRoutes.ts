import { Router } from "express";
import { Client } from "@gradio/client";
import { z } from "zod";
import { env } from "../config/env.js";
import { directorLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const SnapshotTryOnSchema = z.object({
  personImageDataUrl: z.string().min(30),
  garmentImageDataUrl: z.string().min(30),
  category: z.enum(["dress", "top", "jacket", "headwear", "eyewear"]).default("top"),
  prompt: z.string().min(3).max(300).default("virtual garment try-on"),
  preferredBackend: z.enum(["auto", "fal", "replicate", "hf"]).default("auto"),
});

function dataUrlToBlob(dataUrl: string): Blob {
  const idx = dataUrl.indexOf(",");
  if (idx === -1) throw new Error("Invalid image data URL");
  const header = dataUrl.slice(0, idx);
  const body = dataUrl.slice(idx + 1);
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";

  if (header.includes(";base64")) {
    return new Blob([Buffer.from(body, "base64")], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

function mapFalCategory(cat: string): "tops" | "bottoms" | "one-pieces" | "auto" {
  if (cat === "dress") return "one-pieces";
  if (cat === "top" || cat === "jacket") return "tops";
  return "auto";
}

router.post(
  "/snapshot",
  directorLimiter,
  validateBody(SnapshotTryOnSchema),
  async (req, res) => {
    const {
      personImageDataUrl,
      garmentImageDataUrl,
      category,
      prompt,
      preferredBackend,
    } = req.body as z.infer<typeof SnapshotTryOnSchema>;

    if (!personImageDataUrl.startsWith("data:image/")) {
      res.status(400).json({ message: "Person snapshot must be an image data URL." });
      return;
    }

    // 1. fal.ai FASHN v1.6
    if (
      env.falKey &&
      (preferredBackend === "auto" || preferredBackend === "fal")
    ) {
      try {
        const falRes = await fetch("https://fal.run/fal-ai/fashn/tryon/v1.6", {
          method: "POST",
          headers: {
            Authorization: `Key ${env.falKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model_image: personImageDataUrl,
            garment_image: garmentImageDataUrl,
            category: mapFalCategory(category),
          }),
        });
        const falJson = (await falRes.json().catch(() => ({}))) as {
          images?: Array<{ url?: string }>;
          detail?: string;
          message?: string;
        };
        if (!falRes.ok || !falJson.images?.[0]?.url) {
          throw new Error(falJson.detail || falJson.message || `fal.ai failed (${falRes.status})`);
        }
        res.json({
          imageUrl: falJson.images[0].url,
          provider: "fal-ai/fashn/tryon/v1.6",
        });
        return;
      } catch (err) {
        if (preferredBackend === "fal") {
          res.status(502).json({
            message: err instanceof Error ? err.message : "fal.ai try-on failed.",
          });
          return;
        }
      }
    }

    // 2. Replicate IDM-VTON
    if (
      env.replicateToken &&
      (preferredBackend === "auto" || preferredBackend === "replicate")
    ) {
      try {
        const createRes = await fetch("https://api.replicate.com/v1/predictions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.replicateToken}`,
            "Content-Type": "application/json",
            Prefer: "wait=45",
          },
          body: JSON.stringify({
            version: "c871bb9b046607b680449ecbae55fd8c6d945e0a1948644bf2361b3d021d3ff4",
            input: {
              human_img: personImageDataUrl,
              garm_img: garmentImageDataUrl,
              garment_des: prompt,
              category: category === "dress" ? "dresses" : "upper_body",
            },
          }),
        });
        const pred = (await createRes.json().catch(() => ({}))) as {
          status?: string;
          output?: string | string[];
          error?: string;
          detail?: string;
        };
        if (!createRes.ok || pred.error) {
          throw new Error(pred.error || pred.detail || `Replicate failed (${createRes.status})`);
        }
        const outUrl = Array.isArray(pred.output) ? pred.output[0] : pred.output;
        if (outUrl) {
          res.json({ imageUrl: outUrl, provider: "replicate/idm-vton" });
          return;
        }
      } catch (err) {
        if (preferredBackend === "replicate") {
          res.status(502).json({
            message: err instanceof Error ? err.message : "Replicate try-on failed.",
          });
          return;
        }
      }
    }

    // 3. Hugging Face Gradio Space fallback (yisol/IDM-VTON)
    try {
      const personBlob = dataUrlToBlob(personImageDataUrl);
      const garmentBlob = dataUrlToBlob(garmentImageDataUrl);

      const client = await Client.connect("yisol/IDM-VTON", {
        ...(env.hfToken ? { hf_token: env.hfToken as `hf_${string}` } : {}),
      });

      const result = await client.predict("/tryon", {
        dict: { background: personBlob, layers: [], composite: null },
        garm_img: garmentBlob,
        garment_des: prompt,
        is_checked: true,
        is_checked_crop: false,
        denoise_steps: 25,
        seed: 42,
      });

      const dataArr = result.data as Array<{ url?: string; path?: string } | string>;
      const first = dataArr?.[0];
      const imageUrl =
        typeof first === "string" ? first : first?.url ?? first?.path ?? null;

      if (!imageUrl) {
        throw new Error("Hugging Face Space returned no output image.");
      }

      res.json({ imageUrl, provider: "hf-space/yisol-idm-vton" });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      res.status(503).json({
        message: `Cloud Snapshot AI unavailable (${detail}). Add FAL_KEY, REPLICATE_API_TOKEN, or DECART_API_KEY in server/.env, or use AR Body/Face Fit (Local MediaPipe) for free real-time local fitting.`,
      });
    }
  }
);

export default router;
