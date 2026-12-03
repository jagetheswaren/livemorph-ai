import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Monitor,
  Upload,
  AlertCircle,
  Columns,
  SplitSquareHorizontal,
  Maximize2,
  Shirt,
} from "lucide-react";
import type { GarmentItem } from "@livemorph/shared";
import { useStudioStore } from "../store/studio";

interface LiveCompareProps {
  inputStream: MediaStream | null;
  outputStream: MediaStream | null;
  isCameraLoading: boolean;
  cameraError: string | null;
  mirror: boolean;
  outputVideoRef: React.RefObject<HTMLVideoElement | null>;
  onStartCamera: () => void;
  onStartScreen: () => void;
  onUploadVideo: (file: File) => void;
  onDropGarment?: (garment: GarmentItem) => void;
}

export function LiveCompare({
  inputStream,
  outputStream,
  isCameraLoading,
  cameraError,
  mirror,
  outputVideoRef,
  onStartCamera,
  onStartScreen,
  onUploadVideo,
  onDropGarment,
}: LiveCompareProps) {
  const inputVideoRef = useRef<HTMLVideoElement | null>(null);
  const sideInputVideoRef = useRef<HTMLVideoElement | null>(null);
  const sideOutputVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const {
    compareSplit,
    setCompareSplit,
    compareMode,
    setCompareMode,
    providerId,
    studioMode,
    activeGarment,
    garments,
    sessionStatus,
    sessionDetail,
    connectionQuality,
  } = useStudioStore();

  useEffect(() => {
    if (inputVideoRef.current) {
      inputVideoRef.current.srcObject = inputStream;
    }
    if (sideInputVideoRef.current) {
      sideInputVideoRef.current.srcObject = inputStream;
    }
  }, [inputStream, compareMode]);

  useEffect(() => {
    if (outputVideoRef.current) {
      outputVideoRef.current.srcObject = outputStream;
    }
    if (sideOutputVideoRef.current) {
      sideOutputVideoRef.current.srcObject = outputStream;
    }
  }, [outputStream, compareMode, outputVideoRef]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
    setCompareSplit(Math.round(pct));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadVideo(file);
    e.target.value = "";
  };

  const handleStageDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes("application/livemorph-garment")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setIsDragOver(true);
    }
  };

  const handleStageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setIsDragOver(false);
    const garmentId = e.dataTransfer.getData("application/livemorph-garment");
    if (!garmentId) return;
    e.preventDefault();
    const found = garments.find((g) => g.id === garmentId);
    if (found) onDropGarment?.(found);
  };

  const mirrorClass = mirror ? "-scale-x-100" : "";

  return (
    <div
      onDragOver={handleStageDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleStageDrop}
      className={`relative flex flex-col h-full w-full rounded border bg-[#fafafa] overflow-hidden ${
        isDragOver ? "ring-2 ring-[#2563eb] border-[#2563eb]" : "border-[#e4e4e7]"
      }`}
    >
      {/* Top Canvas Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#e4e4e7] bg-white px-3 py-1.5 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium ${
              sessionStatus === "live"
                ? providerId === "decart"
                  ? "border-blue-200 bg-blue-50 text-[#2563eb]"
                  : "border-amber-200 bg-amber-50 text-amber-800"
                : sessionStatus === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-[#e4e4e7] bg-[#fafafa] text-[#52525b]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sessionStatus === "live"
                  ? providerId === "decart"
                    ? "bg-[#2563eb]"
                    : "bg-amber-500"
                  : sessionStatus === "connecting"
                  ? "bg-amber-500 animate-ping"
                  : sessionStatus === "error"
                  ? "bg-red-600"
                  : "bg-[#a1a1aa]"
              }`}
            />
            {providerId === "decart"
              ? "Live AI · Decart"
              : providerId === "mediapipe-fit"
              ? "AR Body/Face Fit (Local)"
              : "Preview only, no clothing"}
          </span>
          <span className="hidden sm:inline truncate text-xs text-[#52525b]">
            {sessionDetail}
          </span>
          {connectionQuality && (
            <span
              className={`hidden md:inline-flex items-center rounded px-2 py-0.5 text-[10px] font-mono-tech uppercase ${
                connectionQuality === "good"
                  ? "bg-emerald-50 text-emerald-700"
                  : connectionQuality === "fair"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              WebRTC: {connectionQuality}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded border border-[#e4e4e7] bg-[#fafafa] p-0.5">
          <button
            type="button"
            onClick={() => setCompareMode("split")}
            title="Split Compare"
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
              compareMode === "split" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
            }`}
          >
            <SplitSquareHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>
          <button
            type="button"
            onClick={() => setCompareMode("side-by-side")}
            title="Side-by-Side"
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
              compareMode === "side-by-side" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
            }`}
          >
            <Columns className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Side</span>
          </button>
          <button
            type="button"
            onClick={() => setCompareMode("output-only")}
            title="Transformed Output Only"
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
              compareMode === "output-only" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Output</span>
          </button>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center bg-[#f4f4f5] overflow-hidden">
        <input
          id="studio-video-upload"
          name="studioVideoUpload"
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-blue-500/10">
            <div className="rounded border border-[#2563eb] bg-white px-4 py-2 text-xs font-medium text-[#111111]">
              Drop garment onto stage to try on live
            </div>
          </div>
        )}

        {studioMode === "wardrobe" && activeGarment && inputStream && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white/95 px-2.5 py-1 text-[11px] text-[#111111]">
            <Shirt className="h-3.5 w-3.5 text-[#2563eb]" />
            <span>
              <strong>{activeGarment.name}</strong>
              {providerId === "local-shader"
                ? " · Preview only, no clothing"
                : providerId === "mediapipe-fit"
                ? " · Local AR Landmark Fit"
                : ""}
            </span>
          </div>
        )}

        {!inputStream ? (
          <div className="flex flex-col items-center justify-center text-center px-5 py-3 max-w-xl text-[#111111]">
            <Camera className="mb-2 h-6 w-6 text-[#52525b]" />
            <h3 className="text-base font-semibold">Connect a Live Video Source</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
              Video is processed live in your selected engine. Nothing is stored unless you save a recording.
            </p>

            {cameraError && (
              <div className="mt-2.5 flex items-start gap-2 rounded border border-red-200 bg-red-50 px-3 py-1.5 text-left text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={isCameraLoading}
                onClick={onStartCamera}
                className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {isCameraLoading ? "Requesting Camera..." : "Enable Camera"}
              </button>

              <button
                type="button"
                onClick={onStartScreen}
                className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
              >
                <Monitor className="h-3.5 w-3.5 text-[#52525b]" />
                Share Screen
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
              >
                <Upload className="h-3.5 w-3.5 text-[#52525b]" />
                Upload Video
              </button>
            </div>
          </div>
        ) : compareMode === "side-by-side" ? (
          <div className="grid h-full w-full grid-cols-1 md:grid-cols-2 gap-2 p-2 bg-[#f4f4f5]">
            <div className="relative h-full w-full overflow-hidden rounded border border-[#e4e4e7] bg-black">
              <video
                ref={sideInputVideoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${mirrorClass}`}
              />
              <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium uppercase text-[#111111]">
                Original
              </span>
            </div>
            <div className="relative h-full w-full overflow-hidden rounded border border-[#e4e4e7] bg-black">
              <video
                ref={sideOutputVideoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${mirrorClass}`}
              />
              <video ref={outputVideoRef} autoPlay playsInline muted className="hidden" />
              <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium uppercase text-[#111111]">
                {providerId === "decart"
                  ? "AI Transformed"
                  : providerId === "mediapipe-fit"
                  ? "AR Body/Face Fit (Local)"
                  : "Preview only, no clothing"}
              </span>
              {!outputStream && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-white">
                  Press Start Live below to transform feed
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            onPointerMove={compareMode === "split" ? handlePointerMove : undefined}
            className="relative h-full w-full select-none touch-none bg-black"
          >
            <video
              ref={outputVideoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${mirrorClass}`}
            />

            {compareMode === "split" && (
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
              >
                <video
                  ref={inputVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${mirrorClass}`}
                />
              </div>
            )}

            {!outputStream && (
              <video
                ref={compareMode === "output-only" ? inputVideoRef : undefined}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 h-full w-full object-cover ${mirrorClass}`}
              />
            )}

            {compareMode === "split" && outputStream && (
              <div
                className="absolute inset-y-0 z-10 w-0.5 bg-white cursor-ew-resize"
                style={{ left: `${compareSplit}%` }}
                onPointerDown={(e) => {
                  (e.currentTarget.parentElement as HTMLElement)?.setPointerCapture(e.pointerId);
                }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded border border-[#e4e4e7] bg-white text-[10px] font-mono-tech text-[#111111]">
                  ↔
                </div>
              </div>
            )}

            {compareMode === "split" && (
              <>
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium uppercase text-[#111111]">
                  Original
                </span>
                <span className="pointer-events-none absolute right-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium uppercase text-[#111111]">
                  {outputStream
                    ? providerId === "decart"
                      ? "Decart Live AI"
                      : providerId === "mediapipe-fit"
                      ? "AR Fit (Local)"
                      : "Preview only, no clothing"
                    : "Awaiting Output"}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
