import {
  createDecartClient,
  isRealtimeModel,
  models,
  type RealTimeClient,
  type RealTimeModels,
} from "@decartai/sdk";
import type { ResolvedLook } from "@livemorph/shared";
import { requestRealtimeSession } from "../services/api";
import type { ConnectOptions, MorphProvider, MorphSession } from "./types";

function resolveSdkModelId(requested: string): RealTimeModels {
  if (isRealtimeModel(requested)) return requested;
  return "lucy-vton-latest";
}

/**
 * Converts any image source (including SVG data URLs or HTTP URLs) into a
 * 512x512 white-background PNG Blob suitable for Decart realtime `setImage`.
 */
async function toGarmentPngBlob(source: string): Promise<Blob> {
  if (source.startsWith("data:image/png") || source.startsWith("data:image/jpeg") || source.startsWith("data:image/webp")) {
    const res = await fetch(source);
    return res.blob();
  }

  return new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const size = Math.max(512, img.naturalWidth || 512, img.naturalHeight || 512);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable for garment rasterization."));
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);
      const scale = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
      const w = (img.naturalWidth || size) * scale;
      const h = (img.naturalHeight || size) * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to encode garment image as PNG."));
        },
        "image/png"
      );
    };
    img.onerror = () => reject(new Error("Could not load garment image for Decart AI."));
    img.src = source;
  });
}

function mapFriendlyError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (/credit|balance|quota|402/i.test(raw)) {
    return new Error("Decart account has insufficient credits. Check your Decart billing or switch to Preview only, no clothing.");
  }
  if (/401|sign in|unauthorized/i.test(raw)) {
    return new Error("Sign in required before starting a metered Live AI session.");
  }
  if (/DECART_API_KEY|503/i.test(raw)) {
    return new Error("DECART_API_KEY is not configured in server/.env. You can test UI layout with Preview only, no clothing.");
  }
  if (/429|budget|rate limit/i.test(raw)) {
    return new Error(raw);
  }
  return err instanceof Error ? err : new Error(raw);
}

export const decartProvider: MorphProvider = {
  id: "decart",
  label: "Live AI (Decart Lucy SDK)",
  isGenerativeAI: true,
  costPerSecondUsd: 0.018,

  async connect(input: MediaStream, opts: ConnectOptions): Promise<MorphSession> {
    opts.onStatusChange?.("connecting", "Requesting short-lived session token...");

    let sessionGrant;
    try {
      sessionGrant = await requestRealtimeSession({
        modelId: opts.modelId,
        requestedSeconds: opts.requestedSeconds ?? 60,
      });
    } catch (err) {
      throw mapFriendlyError(err);
    }

    opts.onExpiresAt?.(sessionGrant.expiresAt, sessionGrant.allowedSeconds);
    opts.onStatusChange?.("connecting", "Connecting WebRTC stream to Decart...");

    const sdkModelId = resolveSdkModelId(sessionGrant.modelId);
    const model = models.realtime(sdkModelId);

    let initialBlob: Blob | undefined;
    if (opts.initialLook.referenceImageDataUrl) {
      initialBlob = await toGarmentPngBlob(opts.initialLook.referenceImageDataUrl);
    }

    const client = createDecartClient({
      apiKey: sessionGrant.token,
    });

    let realtimeClient: RealTimeClient | null = null;
    let settled = false;

    return new Promise<MorphSession>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          realtimeClient?.disconnect();
          reject(new Error("Timed out waiting for Decart remote video stream."));
        }
      }, 25_000);

      client.realtime
        .connect(input, {
          model,
          mirror: opts.mirror ? "auto" : false,
          preferredVideoCodec: "vp8",
          initialState: {
            prompt: {
              text: opts.initialLook.prompt,
              enhance: opts.initialLook.enhance,
            },
            ...(initialBlob ? { image: initialBlob } : {}),
          },
          onConnectionQuality: (report) => {
            opts.onConnectionQuality?.(report.quality);
          },
          onConnectionChange: (state) => {
            if (state === "connected") {
              opts.onStatusChange?.("live", `Live AI (${sdkModelId})`);
            } else if (state === "reconnecting") {
              opts.onStatusChange?.("connecting", "Reconnecting WebRTC stream...");
            } else if (state === "disconnected") {
              opts.onStatusChange?.("disconnected", "Live AI disconnected");
            }
          },
          onQueuePosition: (qp) => {
            opts.onStatusChange?.("connecting", `In Decart queue (position ${qp.position})...`);
          },
          onCapacityWait: (wait) => {
            opts.onStatusChange?.("connecting", `Waiting for GPU capacity (${wait.attempt})...`);
          },
          onRemoteStream: (remoteStream) => {
            if (!settled && realtimeClient) {
              settled = true;
              window.clearTimeout(timeoutId);
              opts.onStatusChange?.("live", `Live AI (${sdkModelId})`);
              resolve(createSessionWrapper(realtimeClient, sdkModelId, remoteStream, opts));
            } else if (!settled) {
              queueMicrotask(() => {
                if (!settled && realtimeClient) {
                  settled = true;
                  window.clearTimeout(timeoutId);
                  opts.onStatusChange?.("live", `Live AI (${sdkModelId})`);
                  resolve(createSessionWrapper(realtimeClient, sdkModelId, remoteStream, opts));
                }
              });
            }
          },
        })
        .then((rt) => {
          realtimeClient = rt;
          rt.on("error", (err) => {
            const errorObj = mapFriendlyError(err);
            opts.onError?.(errorObj);
            opts.onStatusChange?.("error", errorObj.message);
            if (!settled) {
              settled = true;
              window.clearTimeout(timeoutId);
              reject(errorObj);
            }
          });
          rt.on("sessionEnded", (ended) => {
            opts.onStatusChange?.("disconnected", `Session ended (${ended.reason})`);
          });
        })
        .catch((err) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            const errorObj = mapFriendlyError(err);
            opts.onStatusChange?.("error", errorObj.message);
            reject(errorObj);
          }
        });
    });
  },
};

function createSessionWrapper(
  rt: RealTimeClient,
  modelId: string,
  output: MediaStream,
  opts: ConnectOptions
): MorphSession {
  return {
    providerId: "decart",
    modelId,
    output,
    async setLook(look: ResolvedLook) {
      if (look.referenceImageDataUrl) {
        const blob = await toGarmentPngBlob(look.referenceImageDataUrl);
        await rt.setImage(blob, {
          prompt: look.prompt,
          enhance: look.enhance,
        });
        return;
      }
      await rt.setPrompt(look.prompt, { enhance: look.enhance });
    },
    stop() {
      rt.disconnect();
      opts.onStatusChange?.("disconnected", "Live AI session stopped");
    },
  };
}
