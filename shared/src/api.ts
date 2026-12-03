import { z } from "zod";
import { MorphStackSchema } from "./look.js";

export const SessionRequestSchema = z.object({
  modelId: z.string().min(1).max(64).default("lucy-2.6"),
  requestedSeconds: z.number().int().min(10).max(300).default(60),
});
export type SessionRequest = z.infer<typeof SessionRequestSchema>;

export const EnhancePromptRequestSchema = z.object({
  prompt: z.string().min(1).max(300),
  kind: z.enum(["base", "mood", "detail"]).default("base"),
});
export type EnhancePromptRequest = z.infer<typeof EnhancePromptRequestSchema>;

export const DirectorRequestSchema = z.object({
  idea: z.string().min(2).max(500),
  currentModel: z.string().max(64).optional(),
});
export type DirectorRequest = z.infer<typeof DirectorRequestSchema>;

export const SaveProjectSchema = z.object({
  title: z.string().min(1).max(100),
  stack: MorphStackSchema,
  providerUsed: z.enum(["decart", "mediapipe-fit", "local-shader"]).default("mediapipe-fit"),
  notes: z.string().max(500).optional(),
  durationSeconds: z.number().min(0).max(3600).default(0),
});
export type SaveProjectInput = z.infer<typeof SaveProjectSchema>;

export const SaveRemixSchema = z.object({
  stack: MorphStackSchema,
  tags: z.array(z.string().max(32)).max(6).default([]),
});
export type SaveRemixInput = z.infer<typeof SaveRemixSchema>;

export const AuthCredentialsSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(6).max(128),
  name: z.string().min(2).max(60).optional(),
});
export type AuthCredentials = z.infer<typeof AuthCredentialsSchema>;

export interface ModelCatalogEntry {
  id: string;
  label: string;
  description: string;
  costPerSecondUsd: number;
  creditsPerSecond: number;
  supportsReferenceImage: boolean;
  defaultFps: number;
  width: number;
  height: number;
}

export const DECART_MODEL_CATALOG: ModelCatalogEntry[] = [
  {
    id: "lucy-vton-latest",
    label: "Lucy Try-On Latest",
    description: "Real-time virtual garment try-on with reference image switching.",
    costPerSecondUsd: 0.018,
    creditsPerSecond: 2,
    supportsReferenceImage: true,
    defaultFps: 20,
    width: 1280,
    height: 720,
  },
  {
    id: "lucy-vton-3.6",
    label: "Lucy Try-On 3.6",
    description: "Pinned virtual wardrobe & outfit transformation model.",
    costPerSecondUsd: 0.018,
    creditsPerSecond: 2,
    supportsReferenceImage: true,
    defaultFps: 20,
    width: 1280,
    height: 720,
  },
  {
    id: "lucy-2.6",
    label: "Lucy 2.6",
    description: "Next-gen real-time generative world & subject transformation.",
    costPerSecondUsd: 0.015,
    creditsPerSecond: 2,
    supportsReferenceImage: true,
    defaultFps: 20,
    width: 1280,
    height: 720,
  },
  {
    id: "lucy-2.5",
    label: "Lucy 2.5",
    description: "Balanced live video editing with fast prompt responsiveness.",
    costPerSecondUsd: 0.012,
    creditsPerSecond: 2,
    supportsReferenceImage: true,
    defaultFps: 20,
    width: 1280,
    height: 720,
  },
  {
    id: "lucy-restyle-2",
    label: "Lucy Restyle 2",
    description: "Full-frame artistic restyling (anime, painterly, cinema grades).",
    costPerSecondUsd: 0.012,
    creditsPerSecond: 2,
    supportsReferenceImage: true,
    defaultFps: 22,
    width: 1280,
    height: 704,
  },
];
