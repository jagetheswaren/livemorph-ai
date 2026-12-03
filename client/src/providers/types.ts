import type { ResolvedLook } from "@livemorph/shared";

export type ProviderId = "decart" | "mediapipe-fit" | "local-shader";

export type SessionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "error"
  | "disconnected";

export interface ConnectOptions {
  modelId: string;
  initialLook: ResolvedLook;
  mirror?: boolean;
  requestedSeconds?: number;
  onStatusChange?: (status: SessionStatus, detail?: string) => void;
  onConnectionQuality?: (quality: "good" | "fair" | "poor" | "critical") => void;
  onError?: (err: Error) => void;
  onExpiresAt?: (expiresAtMs: number, allowedSeconds: number) => void;
}

export interface MorphSession {
  providerId: ProviderId;
  modelId: string;
  output: MediaStream;
  setLook(look: ResolvedLook): Promise<void>;
  stop(): void;
}

export interface MorphProvider {
  readonly id: ProviderId;
  readonly label: string;
  readonly isGenerativeAI: boolean;
  readonly costPerSecondUsd: number;
  connect(input: MediaStream, opts: ConnectOptions): Promise<MorphSession>;
}
