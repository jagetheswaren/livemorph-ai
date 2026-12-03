import { z } from "zod";

export const LayerKindSchema = z.enum(["base", "mood", "detail"]);
export type LayerKind = z.infer<typeof LayerKindSchema>;

export const ShaderStyleSchema = z.enum([
  "cinematic",
  "anime",
  "cyberpunk",
  "fantasy",
  "studio",
  "scifi",
]);
export type ShaderStyle = z.infer<typeof ShaderStyleSchema>;

export const MorphLayerSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  kind: LayerKindSchema,
  label: z.string().min(1).max(60),
  prompt: z.string().min(1).max(300),
  intensity: z.number().min(0).max(1).default(0.75),
  shaderStyle: ShaderStyleSchema.optional(),
});
export type MorphLayer = z.infer<typeof MorphLayerSchema>;

export const DecartModelIdSchema = z.enum([
  "lucy_2_rt",
  "lucy-2.5",
  "lucy-2.6",
  "lucy-restyle-2",
  "lucy-vton-3.6",
  "mirage_v2",
]);
export type DecartModelId = z.infer<typeof DecartModelIdSchema>;

export const MorphStackSchema = z.object({
  id: z.string().max(80).optional(),
  name: z.string().min(1).max(80),
  description: z.string().max(240).optional(),
  layers: z.array(MorphLayerSchema).min(1).max(3),
  referenceImageId: z.string().max(120).optional(),
  recommendedModel: z.string().max(64).optional(),
  forkedFrom: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .optional(),
});
export type MorphStack = z.infer<typeof MorphStackSchema>;

export interface ResolvedLook {
  prompt: string;
  enhance: boolean;
  referenceImageDataUrl?: string;
  garmentCategory?: "dress" | "top" | "jacket" | "headwear" | "eyewear";
  intensity: number;
  shaderParams: ShaderParams;
}

export interface ShaderParams {
  style: ShaderStyle;
  intensity: number;
  edgeStrength: number;
  chromaticAberration: number;
  bloom: number;
  filmGrain: number;
  saturation: number;
  contrast: number;
  warmth: number;
  posterizeLevels: number;
}

/**
 * Merges a MorphStack's layers into a single weighted prompt ordered by intensity.
 */
export function resolvePrompt(stack: MorphStack): string {
  const active = [...stack.layers]
    .filter((l) => l.intensity > 0.05 && l.prompt.trim().length > 0)
    .sort((a, b) => b.intensity - a.intensity);

  if (active.length === 0) {
    return stack.layers[0]?.prompt ?? "Enhance the scene naturally";
  }

  return active
    .map((layer) => {
      const text = layer.prompt.trim();
      if (layer.intensity >= 0.85) return `strongly ${text}`;
      if (layer.intensity <= 0.35) return `subtle ${text}`;
      return text;
    })
    .join(", ");
}

const KEYWORD_TO_STYLE: Array<{ keywords: RegExp; style: ShaderStyle }> = [
  { keywords: /anime|manga|cel|ghibli|illustration|cartoon/i, style: "anime" },
  { keywords: /cyberpunk|neon|synth|blade|hologram|matrix|glitch/i, style: "cyberpunk" },
  { keywords: /fantasy|magic|ethereal|forest|dream|fairy|myth/i, style: "fantasy" },
  { keywords: /sci-?fi|space|future|futuristic|alien|mech|orb/i, style: "scifi" },
  { keywords: /studio|portrait|clean|key light|editorial|podcast/i, style: "studio" },
  { keywords: /cinema|film|movie|trailer|noir|golden|dramatic/i, style: "cinematic" },
];

export function inferShaderStyle(stack: MorphStack): ShaderStyle {
  const baseLayer = stack.layers.find((l) => l.kind === "base") ?? stack.layers[0];
  if (baseLayer?.shaderStyle) return baseLayer.shaderStyle;

  const combined = stack.layers.map((l) => `${l.label} ${l.prompt}`).join(" ");
  for (const rule of KEYWORD_TO_STYLE) {
    if (rule.keywords.test(combined)) return rule.style;
  }
  return "cinematic";
}

/**
 * Derives deterministic WebGL shader parameters from a MorphStack so the
 * local Preview Mode responds meaningfully to layer weights and keywords.
 */
export function resolveShaderParams(stack: MorphStack): ShaderParams {
  const style = inferShaderStyle(stack);
  const base = stack.layers.find((l) => l.kind === "base");
  const mood = stack.layers.find((l) => l.kind === "mood");
  const detail = stack.layers.find((l) => l.kind === "detail");

  const baseWeight = base?.intensity ?? 0.75;
  const moodWeight = mood?.intensity ?? 0.5;
  const detailWeight = detail?.intensity ?? 0.45;
  const avgIntensity = Math.min(
    1,
    Math.max(0.15, (baseWeight * 0.5 + moodWeight * 0.3 + detailWeight * 0.2))
  );

  const combinedText = stack.layers.map((l) => l.prompt).join(" ").toLowerCase();
  const hasGrain = /grain|film|vintage|retro|analog|35mm/i.test(combinedText);
  const hasNeon = /neon|glow|cyber|laser|bloom|hologram/i.test(combinedText);
  const hasWarm = /golden|warm|sunset|amber|fire|autumn/i.test(combinedText);
  const hasCool = /rain|night|blue|ice|moon|cyber|scifi|cold/i.test(combinedText);

  const defaults: Record<ShaderStyle, Omit<ShaderParams, "style" | "intensity">> = {
    cinematic: {
      edgeStrength: 0.08,
      chromaticAberration: 0.15,
      bloom: 0.25,
      filmGrain: 0.35,
      saturation: 1.08,
      contrast: 1.22,
      warmth: 0.12,
      posterizeLevels: 0,
    },
    anime: {
      edgeStrength: 0.85,
      chromaticAberration: 0.04,
      bloom: 0.32,
      filmGrain: 0.04,
      saturation: 1.38,
      contrast: 1.18,
      warmth: 0.06,
      posterizeLevels: 6,
    },
    cyberpunk: {
      edgeStrength: 0.35,
      chromaticAberration: 0.75,
      bloom: 0.72,
      filmGrain: 0.18,
      saturation: 1.42,
      contrast: 1.28,
      warmth: -0.25,
      posterizeLevels: 0,
    },
    fantasy: {
      edgeStrength: 0.12,
      chromaticAberration: 0.12,
      bloom: 0.78,
      filmGrain: 0.08,
      saturation: 1.3,
      contrast: 1.08,
      warmth: 0.22,
      posterizeLevels: 0,
    },
    studio: {
      edgeStrength: 0.04,
      chromaticAberration: 0.02,
      bloom: 0.15,
      filmGrain: 0.05,
      saturation: 1.05,
      contrast: 1.16,
      warmth: 0.05,
      posterizeLevels: 0,
    },
    scifi: {
      edgeStrength: 0.28,
      chromaticAberration: 0.45,
      bloom: 0.58,
      filmGrain: 0.12,
      saturation: 1.18,
      contrast: 1.26,
      warmth: -0.3,
      posterizeLevels: 0,
    },
  };

  const d = defaults[style];
  return {
    style,
    intensity: avgIntensity,
    edgeStrength: Math.min(1, d.edgeStrength * (0.5 + detailWeight * 0.8)),
    chromaticAberration: Math.min(1, (hasNeon ? Math.max(d.chromaticAberration, 0.55) : d.chromaticAberration) * (0.4 + detailWeight * 0.9)),
    bloom: Math.min(1, (hasNeon ? Math.max(d.bloom, 0.65) : d.bloom) * (0.5 + moodWeight * 0.7)),
    filmGrain: Math.min(1, (hasGrain ? Math.max(d.filmGrain, 0.45) : d.filmGrain) * (0.3 + detailWeight * 0.9)),
    saturation: 1 + (d.saturation - 1) * (0.4 + moodWeight * 0.8),
    contrast: 1 + (d.contrast - 1) * (0.5 + baseWeight * 0.7),
    warmth: hasWarm ? Math.max(d.warmth, 0.25) : hasCool ? Math.min(d.warmth, -0.22) : d.warmth,
    posterizeLevels: d.posterizeLevels,
  };
}
