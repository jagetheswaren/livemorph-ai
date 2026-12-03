import { create } from "zustand";
import {
  BUILTIN_GARMENTS,
  BUILTIN_PRESETS,
  buildOutfitPrompt,
  buildTryOnPrompt,
  resolvePrompt,
  resolveShaderParams,
  type GarmentItem,
  type MorphLayer,
  type MorphStack,
  type ResolvedLook,
} from "@livemorph/shared";
import type { ProviderId, SessionStatus } from "../providers/types";

export interface SavedRemixItem {
  _id?: string;
  id: string;
  stack: MorphStack;
  tags: string[];
  createdAt: string;
}

export interface SavedProjectItem {
  _id?: string;
  id: string;
  title: string;
  stack: MorphStack;
  providerUsed: ProviderId;
  durationSeconds: number;
  notes?: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export type StudioMode = "wardrobe" | "looks" | "upload";

interface StudioState {
  theme: "dark" | "light";
  studioMode: StudioMode;
  providerId: ProviderId;
  modelId: string;
  stack: MorphStack;
  garments: GarmentItem[];
  activeGarment: GarmentItem | null;
  secondaryGarment: GarmentItem | null;
  referenceImageDataUrl: string | null;
  enhancePrompt: boolean;
  mirror: boolean;
  compareSplit: number;
  compareMode: "split" | "side-by-side" | "output-only";
  sessionStatus: SessionStatus;
  sessionDetail: string;
  connectionQuality: "good" | "fair" | "poor" | "critical" | null;
  sessionElapsedSeconds: number;
  sessionCapSeconds: number;
  sessionCostUsd: number;
  user: AuthUser | null;
  serverStatus: {
    decartConfigured: boolean;
    falConfigured?: boolean;
    replicateConfigured?: boolean;
    hfConfigured?: boolean;
    llmConfigured: boolean;
    mongoConnected: boolean;
    dailyBudgetSeconds: number;
    maxSessionSeconds: number;
  } | null;
  remixes: SavedRemixItem[];
  projects: SavedProjectItem[];
  historyStacks: MorphStack[];

  toggleTheme: () => void;
  setStudioMode: (mode: StudioMode) => void;
  setProviderId: (id: ProviderId) => void;
  setModelId: (id: string) => void;
  setStack: (stack: MorphStack) => void;
  previewStack: (stack: MorphStack) => void;
  updateLayer: (index: number, patch: Partial<MorphLayer>) => void;
  addLayer: (kind: MorphLayer["kind"]) => void;
  removeLayer: (index: number) => void;
  setGarments: (items: GarmentItem[]) => void;
  addCustomGarment: (item: GarmentItem) => void;
  removeGarment: (id: string) => void;
  selectGarment: (item: GarmentItem | null) => void;
  selectSecondaryGarment: (item: GarmentItem | null) => void;
  setReferenceImage: (dataUrl: string | null) => void;
  setEnhancePrompt: (val: boolean) => void;
  setMirror: (val: boolean) => void;
  setCompareSplit: (val: number) => void;
  setCompareMode: (mode: "split" | "side-by-side" | "output-only") => void;
  setSessionStatus: (status: SessionStatus, detail?: string) => void;
  setConnectionQuality: (q: "good" | "fair" | "poor" | "critical" | null) => void;
  setSessionTick: (elapsed: number, costUsd: number) => void;
  setSessionCapSeconds: (cap: number) => void;
  setUser: (user: AuthUser | null) => void;
  setServerStatus: (status: StudioState["serverStatus"]) => void;
  setRemixes: (remixes: SavedRemixItem[]) => void;
  addLocalRemix: (remix: SavedRemixItem) => void;
  setProjects: (projects: SavedProjectItem[]) => void;
  addLocalProject: (project: SavedProjectItem) => void;
  getResolvedLook: () => ResolvedLook;
}

const DEFAULT_STACK: MorphStack = structuredClone(BUILTIN_PRESETS[0].stack);

export const useStudioStore = create<StudioState>((set, get) => ({
  theme: "light",
  studioMode: "wardrobe",
  providerId: "decart",
  modelId: "lucy-vton-latest",
  stack: DEFAULT_STACK,
  garments: BUILTIN_GARMENTS,
  activeGarment: BUILTIN_GARMENTS[0],
  secondaryGarment: null,
  referenceImageDataUrl: null,
  enhancePrompt: true,
  mirror: true,
  compareSplit: 50,
  compareMode: "split",
  sessionStatus: "idle",
  sessionDetail: "Select a garment and click Try on to begin.",
  connectionQuality: null,
  sessionElapsedSeconds: 0,
  sessionCapSeconds: 120,
  sessionCostUsd: 0,
  user: null,
  serverStatus: null,
  remixes: [],
  projects: [],
  historyStacks: [DEFAULT_STACK],

  toggleTheme: () =>
    set((s) => {
      const next = s.theme === "dark" ? "light" : "dark";
      const root = document.documentElement;
      root.classList.remove("dark", "light");
      root.classList.add(next);
      return { theme: next };
    }),

  setStudioMode: (studioMode) =>
    set((s) => ({
      studioMode,
      modelId:
        studioMode === "wardrobe"
          ? "lucy-vton-3.6"
          : s.stack.recommendedModel ?? "lucy-2.6",
    })),

  setProviderId: (providerId) => set({ providerId }),
  setModelId: (modelId) => set({ modelId }),

  setStack: (stack) =>
    set((s) => {
      const cloned = structuredClone(stack);
      const filtered = s.historyStacks.filter((h) => h.name !== cloned.name);
      return {
        stack: cloned,
        modelId:
          s.studioMode === "wardrobe"
            ? "lucy-vton-3.6"
            : stack.recommendedModel ?? s.modelId,
        historyStacks: [cloned, ...filtered].slice(0, 8),
      };
    }),

  previewStack: (stack) =>
    set((s) => ({
      stack: structuredClone(stack),
      modelId:
        s.studioMode === "wardrobe"
          ? "lucy-vton-3.6"
          : stack.recommendedModel ?? s.modelId,
    })),

  updateLayer: (index, patch) =>
    set((s) => {
      const nextLayers = s.stack.layers.map((layer, idx) =>
        idx === index ? { ...layer, ...patch } : layer
      );
      return { stack: { ...s.stack, layers: nextLayers } };
    }),

  addLayer: (kind) =>
    set((s) => {
      if (s.stack.layers.length >= 3) return s;
      const defaults: Record<MorphLayer["kind"], MorphLayer> = {
        base: {
          id: `layer-${Date.now()}`,
          kind: "base",
          label: "Base Look",
          prompt: "Transform the scene into a stylized cinematic world",
          intensity: 0.8,
        },
        mood: {
          id: `layer-${Date.now()}`,
          kind: "mood",
          label: "Atmosphere",
          prompt: "dramatic atmospheric rim lighting",
          intensity: 0.65,
        },
        detail: {
          id: `layer-${Date.now()}`,
          kind: "detail",
          label: "Fine Detail",
          prompt: "subtle 35mm film grain and soft lens bloom",
          intensity: 0.45,
        },
      };
      return {
        stack: {
          ...s.stack,
          layers: [...s.stack.layers, defaults[kind]],
        },
      };
    }),

  removeLayer: (index) =>
    set((s) => {
      if (s.stack.layers.length <= 1) return s;
      return {
        stack: {
          ...s.stack,
          layers: s.stack.layers.filter((_, i) => i !== index),
        },
      };
    }),

  setGarments: (items) =>
    set({
      garments: [...items, ...BUILTIN_GARMENTS.filter((b) => !items.some((x) => x.id === b.id))],
    }),

  addCustomGarment: (item) =>
    set((s) => ({
      garments: [item, ...s.garments],
      activeGarment: item,
    })),

  removeGarment: (id) =>
    set((s) => ({
      garments: s.garments.filter((g) => g.id !== id),
      activeGarment: s.activeGarment?.id === id ? null : s.activeGarment,
      secondaryGarment: s.secondaryGarment?.id === id ? null : s.secondaryGarment,
    })),

  selectGarment: (activeGarment) => set({ activeGarment }),
  selectSecondaryGarment: (secondaryGarment) => set({ secondaryGarment }),

  setReferenceImage: (referenceImageDataUrl) => set({ referenceImageDataUrl }),
  setEnhancePrompt: (enhancePrompt) => set({ enhancePrompt }),
  setMirror: (mirror) => set({ mirror }),
  setCompareSplit: (compareSplit) => set({ compareSplit }),
  setCompareMode: (compareMode) => set({ compareMode }),
  setSessionStatus: (sessionStatus, detail) =>
    set((s) => ({
      sessionStatus,
      sessionDetail: detail ?? s.sessionDetail,
    })),
  setConnectionQuality: (connectionQuality) => set({ connectionQuality }),
  setSessionTick: (sessionElapsedSeconds, sessionCostUsd) =>
    set({ sessionElapsedSeconds, sessionCostUsd }),
  setSessionCapSeconds: (sessionCapSeconds) => set({ sessionCapSeconds }),
  setUser: (user) => set({ user }),
  setServerStatus: (serverStatus) => set({ serverStatus }),
  setRemixes: (remixes) => set({ remixes }),
  addLocalRemix: (remix) => set((s) => ({ remixes: [remix, ...s.remixes] })),
  setProjects: (projects) => set({ projects }),
  addLocalProject: (project) => set((s) => ({ projects: [project, ...s.projects] })),

  getResolvedLook: () => {
    const {
      studioMode,
      stack,
      enhancePrompt,
      referenceImageDataUrl,
      activeGarment,
      secondaryGarment,
    } = get();

    const shaderParams = resolveShaderParams(stack);

    if (studioMode === "wardrobe" && activeGarment) {
      const prompt = secondaryGarment
        ? buildOutfitPrompt(activeGarment, secondaryGarment)
        : activeGarment.prompt || buildTryOnPrompt(activeGarment);

      return {
        prompt,
        enhance: enhancePrompt,
        referenceImageDataUrl: referenceImageDataUrl ?? activeGarment.imageDataUrl,
        garmentCategory: activeGarment.category,
        intensity: shaderParams.intensity,
        shaderParams: {
          ...shaderParams,
          style: "studio",
        },
      };
    }

    return {
      prompt: resolvePrompt(stack),
      enhance: enhancePrompt,
      referenceImageDataUrl: referenceImageDataUrl ?? undefined,
      intensity: shaderParams.intensity,
      shaderParams,
    };
  },
}));
