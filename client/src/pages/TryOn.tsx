import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BUILTIN_GARMENTS,
  buildTryOnPrompt,
  type GarmentItem,
} from "@livemorph/shared";
import {
  Camera,
  Square,
  Columns,
  Image as ImageIcon,
  Circle,
  RotateCcw,
  Download,
  AlertCircle,
  Upload,
  Sparkles,
  Loader2,
  X,
} from "lucide-react";
import { useCamera } from "../hooks/useCamera";
import { useMorphSession } from "../hooks/useMorphSession";
import { useRecorder } from "../hooks/useRecorder";
import { usePersonDetector } from "../hooks/usePersonDetector";
import { useStudioStore } from "../store/studio";
import { checkGarmentFile } from "../utils/garmentChecker";
import {
  fetchGarments,
  generateSnapshotTryOn,
  saveGarment,
} from "../services/api";
import type { ProviderId } from "../providers/types";

function getAllowedParentOrigins(): string[] {
  const configured =
    (import.meta.env.VITE_ALLOWED_EMBED_ORIGINS as string | undefined) ?? "";
  const list = configured
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (typeof window !== "undefined") {
    list.push(window.location.origin);
  }
  return list;
}

function captureVideoFrameAsDataUrl(video: HTMLVideoElement): string | null {
  if (video.readyState < 2) return null;
  const c = document.createElement("canvas");
  c.width = video.videoWidth || 720;
  c.height = video.videoHeight || 720;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.9);
}

export function TryOn() {
  const [searchParams] = useSearchParams();
  const isWidget = searchParams.get("widget") === "1";

  const originalVideoRef = useRef<HTMLVideoElement | null>(null);
  const outputVideoRef = useRef<HTMLVideoElement | null>(null);
  const garmentFileRef = useRef<HTMLInputElement | null>(null);
  const photoFitFileRef = useRef<HTMLInputElement | null>(null);
  const videoUploadRef = useRef<HTMLInputElement | null>(null);

  const [compareOpen, setCompareOpen] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [garmentWarnings, setGarmentWarnings] = useState<string[]>([]);
  const [garmentError, setGarmentError] = useState<string | null>(null);

  // Alternative Snapshot Generative AI Fit state (fal.ai / Replicate / HF Space)
  const [photoFitLoading, setPhotoFitLoading] = useState(false);
  const [photoFitError, setPhotoFitError] = useState<string | null>(null);
  const [photoFitResult, setPhotoFitResult] = useState<{
    imageUrl: string;
    provider: string;
  } | null>(null);

  const {
    garments,
    setGarments,
    addCustomGarment,
    activeGarment,
    selectGarment,
    providerId,
    setProviderId,
    setStudioMode,
    setModelId,
    sessionStatus,
    sessionDetail,
    sessionElapsedSeconds,
    sessionCapSeconds,
    sessionCostUsd,
    serverStatus,
  } = useStudioStore();

  const camera = useCamera();
  const morph = useMorphSession();
  const recorder = useRecorder();

  useEffect(() => {
    setStudioMode("wardrobe");
    if (providerId === "decart") {
      setModelId("lucy-vton-latest");
    }
    fetchGarments()
      .then((res) => {
        if (res.garments.length > 0) setGarments(res.garments);
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (originalVideoRef.current) {
      originalVideoRef.current.srcObject = camera.stream;
    }
  }, [camera.stream, compareOpen]);

  useEffect(() => {
    if (outputVideoRef.current) {
      outputVideoRef.current.srcObject = morph.outputStream ?? camera.stream;
    }
  }, [morph.outputStream, camera.stream, compareOpen]);

  useEffect(() => {
    recorder.attachRollingBuffer(morph.outputStream);
    return () => recorder.stopRollingBuffer();
  }, [morph.outputStream]); // eslint-disable-line react-hooks/exhaustive-deps

  // Widget postMessage listener (origin-validated)
  useEffect(() => {
    const allowed = getAllowedParentOrigins();
    const onMessage = (ev: MessageEvent) => {
      if (!allowed.includes(ev.origin) && !ev.origin.startsWith("http://localhost:")) {
        return;
      }
      const data = ev.data as {
        type?: string;
        garmentImageUrl?: string;
        description?: string;
      };
      if (data?.type === "livemorph:select-garment" && data.garmentImageUrl) {
        const desc = (data.description ?? "Selected garment").slice(0, 60);
        const externalItem: GarmentItem = {
          id: `ext-${Date.now()}`,
          name: desc,
          category: "top",
          color: "selected",
          material: "fabric",
          fit: "tailored",
          prompt: `Substitute the person's current top with ${desc}, preserving natural pose, face identity, and lighting.`,
          imageDataUrl: data.garmentImageUrl,
        };
        selectGarment(externalItem);
        if (morph.isLive) {
          queueMicrotask(() => void morph.applyCurrentLook());
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [morph, selectGarment]);

  const startTryOnWithGarment = useCallback(
    async (item: GarmentItem) => {
      setConsentAccepted(true);
      setStudioMode("wardrobe");
      selectGarment(item);

      if (morph.isLive) {
        queueMicrotask(() => {
          void morph.applyCurrentLook();
        });
        return;
      }

      const stream = camera.stream ?? (await camera.startCamera());
      if (!stream) return;

      if (providerId === "decart" && serverStatus && !serverStatus.decartConfigured) {
        morph.setSessionError(
          "DECART_API_KEY is missing in server/.env. You can use free AR Body/Face Fit (Local MediaPipe), AI Photo Fit (fal.ai / Replicate / HF), or Preview only, no clothing."
        );
        return;
      }

      await morph.startSession(stream);
    },
    [camera, morph, providerId, selectGarment, serverStatus, setStudioMode]
  );

  const handleStopAll = useCallback(() => {
    morph.stopSession();
    camera.stopInput();
  }, [camera, morph]);

  const handleSwitchProviderAndStart = async (nextProvider: ProviderId) => {
    setProviderId(nextProvider);
    morph.setSessionError(null);
    const stream = camera.stream ?? (await camera.startCamera());
    if (!stream) return;
    queueMicrotask(() => {
      void morph.startSession(stream);
    });
  };

  const handleRunPhotoFit = async (personImageDataUrl: string) => {
    const targetGarment = activeGarment ?? BUILTIN_GARMENTS[0];
    setPhotoFitError(null);
    setPhotoFitLoading(true);
    try {
      const res = await generateSnapshotTryOn({
        personImageDataUrl,
        garmentImageDataUrl: targetGarment.imageDataUrl,
        category: targetGarment.category,
        prompt: targetGarment.prompt,
      });
      setPhotoFitResult(res);
    } catch (err) {
      setPhotoFitError(
        err instanceof Error ? err.message : "Snapshot AI try-on failed."
      );
    } finally {
      setPhotoFitLoading(false);
    }
  };

  const handlePhotoFitClick = () => {
    setPhotoFitError(null);
    if (camera.stream && outputVideoRef.current) {
      const frame = captureVideoFrameAsDataUrl(outputVideoRef.current);
      if (frame) {
        void handleRunPhotoFit(frame);
        return;
      }
    }
    photoFitFileRef.current?.click();
  };

  const handleUploadGarment = async (file: File) => {
    setGarmentError(null);
    setGarmentWarnings([]);
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const check = await checkGarmentFile(file, reader.result);
      if (!check.ok) {
        setGarmentError(check.error ?? "Invalid garment image.");
        return;
      }
      setGarmentWarnings(check.warnings);
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Custom Garment";
      const payload = {
        name: cleanName,
        category: "top" as const,
        color: "custom",
        material: "tailored fabric",
        fit: "natural",
        prompt: buildTryOnPrompt({
          name: cleanName,
          category: "top",
          color: "custom",
          material: "tailored fabric",
          fit: "natural",
        }),
        imageDataUrl: reader.result,
        isCustom: true,
      };
      try {
        const res = await saveGarment(payload);
        addCustomGarment(res.garment);
      } catch {
        addCustomGarment({ id: `garment-${Date.now()}`, ...payload });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnterFrame = useCallback(() => {
    if (!morph.isLive && camera.stream && activeGarment) {
      void morph.startSession(camera.stream);
    }
  }, [activeGarment, camera.stream, morph]);

  const handleLeaveFrame = useCallback(() => {
    if (morph.isLive) {
      morph.stopSession();
    }
  }, [morph]);

  const personDetector = usePersonDetector({
    enabled: autoMode,
    stream: camera.stream,
    isLive: morph.isLive,
    onEnterFrame: handleEnterFrame,
    onLeaveFrame: handleLeaveFrame,
  });

  const displayGarments =
    garments.length > 0 ? garments.slice(0, 6) : BUILTIN_GARMENTS.slice(0, 6);
  const mm = String(Math.floor(sessionElapsedSeconds / 60)).padStart(2, "0");
  const ss = String(sessionElapsedSeconds % 60).padStart(2, "0");

  return (
    <div className={`mx-auto max-w-5xl px-4 ${isWidget ? "py-3" : "py-6"}`}>
      {!isWidget && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#111111]">
              Virtual Try-On
            </h1>
            <p className="text-xs text-[#52525b]">
              Pick a garment and click <strong>Try on</strong>, or use free{" "}
              <strong>AR Body/Face Fit</strong> or <strong>AI Photo Fit</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-tech text-[#52525b]">
            <span>
              {mm}:{ss} / {sessionCapSeconds}s
            </span>
            <span>·</span>
            <span>
              {providerId === "decart"
                ? `$${sessionCostUsd.toFixed(2)}`
                : providerId === "mediapipe-fit"
                ? "$0.00 (Local AR Fit)"
                : "$0.00 (Preview only)"}
            </span>
          </div>
        </div>
      )}

      {/* Hidden Video Upload for no-camera live AR/AI testing */}
      <input
        id="tryon-video-upload"
        name="tryonVideoUpload"
        ref={videoUploadRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setConsentAccepted(true);
          const stream = await camera.startUploadedVideo(f);
          if (stream) {
            await morph.startSession(stream);
          }
        }}
      />

      {/* Hidden Photo Upload for AI Photo Fit when camera is off */}
      <input
        id="tryon-photo-fit-upload"
        name="photoFitUpload"
        ref={photoFitFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              void handleRunPhotoFit(reader.result);
            }
          };
          reader.readAsDataURL(f);
          e.target.value = "";
        }}
      />

      {/* Garment Row */}
      <div className="mb-4 rounded border border-[#e4e4e7] bg-[#fafafa] p-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#111111]">
            Garments ({displayGarments.length})
          </span>
          <div className="flex items-center gap-2">
            <input
              id="tryon-garment-upload"
              name="garmentUpload"
              ref={garmentFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadGarment(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => garmentFileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5]"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Garment
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {displayGarments.map((item) => {
            const isSelected = activeGarment?.id === item.id;
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded border bg-white p-2 ${
                  isSelected ? "border-[#2563eb]" : "border-[#e4e4e7]"
                }`}
              >
                <div>
                  <div className="h-24 w-full overflow-hidden rounded bg-white">
                    <img
                      src={item.imageDataUrl}
                      alt={item.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="mt-1.5 truncate text-xs font-medium text-[#111111]">
                    {item.name}
                  </div>
                  <div className="truncate text-[11px] text-[#52525b]">
                    {item.category}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void startTryOnWithGarment(item)}
                  className="mt-2 w-full rounded bg-[#2563eb] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8] transition-colors"
                >
                  {isSelected && morph.isLive ? "Active" : "Try on"}
                </button>
              </div>
            );
          })}
        </div>

        {garmentError && (
          <p className="mt-2.5 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
            {garmentError}
          </p>
        )}
        {garmentWarnings.length > 0 && (
          <div className="mt-2.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            {garmentWarnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}
      </div>

      {/* Error / Fallback Banner */}
      {(morph.sessionError || camera.error || photoFitError) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <div>
              <div className="font-medium">{photoFitError || morph.sessionError || camera.error}</div>
              {camera.error && (
                <div className="mt-1 text-[11px] text-red-700">
                  Tip: Click the camera/lock icon in your browser address bar → Allow Camera, and check Windows Settings → Privacy & security → Camera. Or test right away without a camera using <strong>Upload Video</strong> or <strong>Try on Photo</strong>.
                </div>
              )}
              {!camera.error && !serverStatus?.decartConfigured && (
                <div className="mt-1 text-[11px] text-red-700">
                  No Decart key? Use free <strong>AR Body/Face Fit (Local MediaPipe)</strong> or configure{" "}
                  <code className="font-mono-tech">FAL_KEY</code> /{" "}
                  <code className="font-mono-tech">REPLICATE_API_TOKEN</code> in{" "}
                  <Link to="/settings" className="underline font-medium">
                    Settings
                  </Link>
                  .
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {camera.error && (
              <>
                <button
                  type="button"
                  onClick={() => videoUploadRef.current?.click()}
                  className="rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
                >
                  Upload Video Instead
                </button>
                <button
                  type="button"
                  onClick={() => photoFitFileRef.current?.click()}
                  className="rounded border border-[#2563eb] bg-white px-3 py-1.5 text-xs font-medium text-[#2563eb] hover:bg-blue-50"
                >
                  Try on Photo
                </button>
              </>
            )}

            {morph.sessionError && providerId === "decart" && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSwitchProviderAndStart("mediapipe-fit")}
                  className="rounded border border-[#2563eb] bg-white px-3 py-1.5 text-xs font-medium text-[#2563eb] hover:bg-blue-50"
                >
                  Use AR Body/Face Fit (Free)
                </button>
                <button
                  type="button"
                  onClick={() => void handleSwitchProviderAndStart("local-shader")}
                  className="rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
                >
                  Preview only, no clothing
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Single Clean Camera Stage */}
      <div className="rounded border border-[#e4e4e7] bg-[#fafafa] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-white px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#111111]">
              {providerId === "decart"
                ? "Decart Live Try-On (lucy-vton-latest)"
                : providerId === "mediapipe-fit"
                ? "AR Body/Face Fit (Local MediaPipe, Free)"
                : "Preview only, no clothing (WebGL shader)"}
            </span>
            <span className="text-[#52525b]">· {sessionDetail}</span>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="tryon-auto-connect"
              className="inline-flex items-center gap-1.5 text-xs text-[#52525b] cursor-pointer"
            >
              <input
                id="tryon-auto-connect"
                name="autoConnect"
                type="checkbox"
                checked={autoMode}
                onChange={(e) => setAutoMode(e.target.checked)}
                className="accent-[#2563eb]"
              />
              Auto-connect ({personDetector.status})
            </label>
          </div>
        </div>

        <div className="relative flex min-h-[380px] items-center justify-center bg-[#f4f4f5]">
          {!camera.stream ? (
            <div className="max-w-md px-6 py-10 text-center">
              <Camera className="mx-auto mb-3 h-7 w-7 text-[#52525b]" />
              <p className="text-sm font-medium text-[#111111]">Camera is off</p>
              <p className="mt-1 text-xs text-[#52525b]">
                {consentAccepted
                  ? "Click Enable Camera, Try on above, or test AI Photo Fit with an uploaded photo."
                  : "Privacy notice: live camera frames stay local in MediaPipe AR Fit or go to the selected AI provider only during an active session."}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={camera.isLoading}
                  onClick={() => {
                    setConsentAccepted(true);
                    void camera.startCamera();
                  }}
                  className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-4 py-2 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {camera.isLoading ? "Starting Camera..." : "Enable Camera"}
                </button>
                <button
                  type="button"
                  onClick={() => videoUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#52525b]" />
                  Upload Video
                </button>
                <button
                  type="button"
                  disabled={photoFitLoading}
                  onClick={() => photoFitFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#fafafa] disabled:opacity-50"
                >
                  {photoFitLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#2563eb]" />
                  )}
                  Try on Photo (No Camera)
                </button>
              </div>
            </div>
          ) : compareOpen ? (
            <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-2 p-2 bg-[#f4f4f5]">
              <div className="relative overflow-hidden rounded border border-[#e4e4e7] bg-black">
                <video
                  ref={originalVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-[360px] w-full object-cover -scale-x-100"
                />
                <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#111111]">
                  Original
                </span>
              </div>
              <div className="relative overflow-hidden rounded border border-[#e4e4e7] bg-black">
                <video
                  ref={outputVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-[360px] w-full object-cover -scale-x-100"
                />
                <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#111111]">
                  {morph.outputStream
                    ? providerId === "decart"
                      ? "Try-On AI"
                      : providerId === "mediapipe-fit"
                      ? "AR Body/Face Fit (Local)"
                      : "Preview only, no clothing"
                    : "Awaiting output"}
                </span>
              </div>
            </div>
          ) : (
            <div className="relative w-full bg-black">
              <video
                ref={outputVideoRef}
                autoPlay
                playsInline
                muted
                className="h-[420px] w-full object-cover -scale-x-100"
              />
              {activeGarment && (
                <div className="absolute left-3 top-3 rounded border border-[#e4e4e7] bg-white/95 px-2.5 py-1 text-xs font-medium text-[#111111]">
                  {activeGarment.name}
                  {providerId === "local-shader"
                    ? " · Preview only, no clothing"
                    : providerId === "mediapipe-fit"
                    ? " · Local AR Landmark Fit"
                    : ""}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Bottom Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4e7] bg-white px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!camera.stream && sessionStatus !== "live"}
              onClick={handleStopAll}
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>

            <button
              type="button"
              disabled={!camera.stream}
              onClick={() => setCompareOpen(!compareOpen)}
              className={`inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-medium disabled:opacity-40 ${
                compareOpen
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[#e4e4e7] bg-white text-[#111111] hover:bg-[#f4f4f5]"
              }`}
            >
              <Columns className="h-3.5 w-3.5" />
              Compare
            </button>

            <button
              type="button"
              disabled={!morph.outputStream && !camera.stream}
              onClick={() => recorder.captureScreenshot(outputVideoRef.current)}
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Snapshot
            </button>

            <button
              type="button"
              disabled={photoFitLoading}
              onClick={handlePhotoFitClick}
              title="Generate realistic AI garment fit on current frame or uploaded photo (fal / Replicate / HF)"
              className="inline-flex items-center gap-1 rounded border border-[#2563eb] bg-white px-3 py-1.5 text-xs font-medium text-[#2563eb] hover:bg-blue-50 disabled:opacity-40"
            >
              {photoFitLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              AI Photo Fit
            </button>

            <button
              type="button"
              disabled={!morph.outputStream}
              onClick={() =>
                recorder.isRecording
                  ? recorder.stopRecording()
                  : recorder.startRecording(morph.outputStream)
              }
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40"
            >
              <Circle
                className={`h-3 w-3 ${
                  recorder.isRecording ? "fill-red-600 text-red-600" : "text-[#52525b]"
                }`}
              />
              {recorder.isRecording ? `Stop (${recorder.elapsedSeconds}s)` : "Record"}
            </button>

            <button
              type="button"
              disabled={!morph.outputStream || !recorder.isRollingReady}
              onClick={() => void recorder.captureMoment10s()}
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Last 10s
            </button>

            {recorder.lastClip && (
              <button
                type="button"
                onClick={() =>
                  recorder.lastClip && recorder.downloadClip(recorder.lastClip)
                }
                className="inline-flex items-center gap-1 rounded border border-[#2563eb] bg-white px-3 py-1.5 text-xs font-medium text-[#2563eb] hover:bg-blue-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download ({recorder.lastClip.durationSeconds}s)
              </button>
            )}
          </div>

          <select
            id="tryon-provider-select"
            name="tryonProvider"
            aria-label="Try-On Provider"
            value={providerId}
            disabled={sessionStatus === "live"}
            onChange={(e) => setProviderId(e.target.value as ProviderId)}
            className="rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] disabled:opacity-50"
          >
            <option value="decart">Live AI (Decart Try-On)</option>
            <option value="mediapipe-fit">AR Body/Face Fit (Local Free)</option>
            <option value="local-shader">Preview only, no clothing</option>
          </select>
        </div>
      </div>

      {/* AI Photo Fit Result Modal */}
      {photoFitResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded border border-[#e4e4e7] bg-white p-4 text-[#111111]">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">AI Photo Fit Result</h3>
                <p className="text-[11px] font-mono-tech text-[#52525b]">
                  Provider: {photoFitResult.provider}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoFitResult(null)}
                className="rounded p-1 text-[#52525b] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <img
              src={photoFitResult.imageUrl}
              alt="AI Try-On Result"
              className="max-h-[65vh] w-full rounded border border-[#e4e4e7] object-contain bg-[#fafafa]"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPhotoFitResult(null)}
                className="rounded border border-[#e4e4e7] px-3.5 py-1.5 text-xs"
              >
                Close
              </button>
              <a
                href={photoFitResult.imageUrl}
                download={`livemorph-fit-${Date.now()}.png`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-3.5 py-1.5 text-xs font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Save Result
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
