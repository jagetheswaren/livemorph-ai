import type {
  AuthCredentials,
  CreateGarmentInput,
  DirectorRequest,
  EnhancePromptRequest,
  GarmentItem,
  MorphStack,
  SaveProjectInput,
  SaveRemixInput,
  SessionRequest,
} from "@livemorph/shared";
import type { AuthUser, SavedProjectItem, SavedRemixItem } from "../store/studio";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface ServerStatusResponse {
  ok: boolean;
  decartConfigured: boolean;
  falConfigured?: boolean;
  replicateConfigured?: boolean;
  hfConfigured?: boolean;
  llmConfigured: boolean;
  mongoConnected: boolean;
  dailyBudgetSeconds: number;
  maxSessionSeconds: number;
}

export function fetchServerStatus() {
  return jsonFetch<ServerStatusResponse>("/api/health");
}

export interface RealtimeSessionResponse {
  token: string;
  allowedSeconds: number;
  expiresAt: number;
  modelId: string;
  usedTodaySeconds: number;
  dailyBudgetSeconds: number;
}

export function requestRealtimeSession(payload: SessionRequest) {
  return jsonFetch<RealtimeSessionResponse>("/api/session", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface DirectorResponse {
  stack: MorphStack;
  rationale: string;
  source: "llm" | "rule-engine";
}

export function askDirector(payload: DirectorRequest) {
  return jsonFetch<DirectorResponse>("/api/director", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function enhancePromptApi(payload: EnhancePromptRequest) {
  return jsonFetch<{ enhancedPrompt: string; source: "llm" | "rule-engine" }>(
    "/api/director/enhance",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function fetchRemixes() {
  return jsonFetch<{ remixes: SavedRemixItem[] }>("/api/remixes");
}

export function saveRemix(payload: SaveRemixInput) {
  return jsonFetch<{ remix: SavedRemixItem }>("/api/remixes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchProjects() {
  return jsonFetch<{ projects: SavedProjectItem[] }>("/api/projects");
}

export function saveProject(payload: SaveProjectInput) {
  return jsonFetch<{ project: SavedProjectItem }>("/api/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteProject(id: string) {
  return jsonFetch<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function fetchCurrentUser() {
  return jsonFetch<{ user: AuthUser | null }>("/api/auth/me");
}

export function loginUser(creds: AuthCredentials) {
  return jsonFetch<{ user: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(creds),
  });
}

export function registerUser(creds: AuthCredentials) {
  return jsonFetch<{ user: AuthUser }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(creds),
  });
}

export function logoutUser() {
  return jsonFetch<{ ok: boolean }>("/api/auth/logout", {
    method: "POST",
  });
}

export function fetchGarments() {
  return jsonFetch<{ garments: GarmentItem[] }>("/api/garments");
}

export function saveGarment(payload: CreateGarmentInput) {
  return jsonFetch<{ garment: GarmentItem }>("/api/garments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteGarment(id: string) {
  return jsonFetch<{ ok: boolean }>(`/api/garments/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function createMirrorCode() {
  return jsonFetch<{ code: string; expiresAt: number }>("/api/mirror/create", {
    method: "POST",
  });
}

export function sendMirrorCommand(
  code: string,
  payload: { type: "select-preset" | "select-garment" | "set-mode"; payloadId: string }
) {
  return jsonFetch<{ ok: boolean; deliveredTo: number }>(
    `/api/mirror/${encodeURIComponent(code)}/command`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function getMirrorEventsUrl(code: string) {
  return `${API_BASE}/api/mirror/${encodeURIComponent(code)}/events`;
}

export function submitVideoJob(payload: {
  prompt: string;
  modelId: string;
  videoDataUrl: string;
  mimeType: string;
}) {
  return jsonFetch<{ job_id: string; status: string }>("/api/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getVideoJobStatus(jobId: string) {
  return jsonFetch<{ job_id: string; status: string }>(
    `/api/jobs/${encodeURIComponent(jobId)}`
  );
}

export function getVideoJobResultUrl(jobId: string) {
  return `${API_BASE}/api/jobs/${encodeURIComponent(jobId)}/result`;
}

export function generateSnapshotTryOn(payload: {
  personImageDataUrl: string;
  garmentImageDataUrl: string;
  category: "dress" | "top" | "jacket" | "headwear" | "eyewear";
  prompt: string;
  preferredBackend?: "auto" | "fal" | "replicate" | "hf";
}) {
  return jsonFetch<{ imageUrl: string; provider: string }>("/api/tryon/snapshot", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
