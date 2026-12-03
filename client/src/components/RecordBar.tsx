import {
  Camera,
  CameraOff,
  Circle,
  Square,
  RotateCcw,
  Image as ImageIcon,
  Download,
  Play,
  FlipHorizontal2,
  Upload,
  Monitor,
} from "lucide-react";
import { useRef } from "react";
import type { RecordedClip } from "../hooks/useRecorder";
import type { ProviderId, SessionStatus } from "../providers/types";

interface RecordBarProps {
  hasInput: boolean;
  hasOutput: boolean;
  sessionStatus: SessionStatus;
  providerId: ProviderId;
  isRecording: boolean;
  elapsedSeconds: number;
  isRollingReady: boolean;
  lastClip: RecordedClip | null;
  mirror: boolean;
  onStartCamera: () => void;
  onStopInput: () => void;
  onToggleMirror: () => void;
  onStartSession: () => void;
  onStopSession: () => void;
  onToggleRecording: () => void;
  onCaptureMoment10s: () => void;
  onCaptureStill: () => void;
  onDownloadLast: () => void;
  onProviderChange: (id: ProviderId) => void;
  onStartScreen: () => void;
  onUploadVideo: (file: File) => void;
}

export function RecordBar({
  hasInput,
  hasOutput,
  sessionStatus,
  providerId,
  isRecording,
  elapsedSeconds,
  isRollingReady,
  lastClip,
  mirror,
  onStartCamera,
  onStopInput,
  onToggleMirror,
  onStartSession,
  onStopSession,
  onToggleRecording,
  onCaptureMoment10s,
  onCaptureStill,
  onDownloadLast,
  onProviderChange,
  onStartScreen,
  onUploadVideo,
}: RecordBarProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isLive = sessionStatus === "live";
  const isConnecting = sessionStatus === "connecting";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#e4e4e7] bg-white px-3 py-2 text-[#111111]">
      <input
        id="recordbar-video-upload"
        name="recordbarVideoUpload"
        ref={fileRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadVideo(f);
          e.target.value = "";
        }}
      />

      {/* Left: Input controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {hasInput ? (
          <button
            type="button"
            onClick={onStopInput}
            className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            <CameraOff className="h-3.5 w-3.5" />
            Stop Input
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartCamera}
            className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8]"
          >
            <Camera className="h-3.5 w-3.5" />
            Camera
          </button>
        )}

        <button
          type="button"
          onClick={onStartScreen}
          title="Capture Screen"
          className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] hover:bg-[#fafafa]"
        >
          <Monitor className="h-3.5 w-3.5 text-[#52525b]" />
          <span className="hidden sm:inline">Screen</span>
        </button>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title="Upload Video"
          className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] hover:bg-[#fafafa]"
        >
          <Upload className="h-3.5 w-3.5 text-[#52525b]" />
          <span className="hidden sm:inline">Video</span>
        </button>

        <button
          type="button"
          onClick={onToggleMirror}
          title="Mirror Video"
          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs ${
            mirror
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#e4e4e7] bg-white text-[#52525b]"
          }`}
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Center: Recording & Capture */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={!hasOutput}
          onClick={onToggleRecording}
          className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium border disabled:opacity-40 ${
            isRecording
              ? "border-red-300 bg-red-50 text-red-700"
              : "border-[#e4e4e7] bg-white text-[#111111] hover:bg-[#fafafa]"
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3 w-3 fill-red-600 text-red-600" />
              Stop ({elapsedSeconds}s)
            </>
          ) : (
            <>
              <Circle className="h-3 w-3 fill-red-600 text-red-600" />
              Record
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!hasOutput || !isRollingReady}
          onClick={onCaptureMoment10s}
          title="Save up to last 10 seconds"
          className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] hover:bg-[#fafafa] disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#2563eb]" />
          Last 10s
        </button>

        <button
          type="button"
          disabled={!hasOutput}
          onClick={onCaptureStill}
          title="Capture PNG still"
          className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] hover:bg-[#fafafa] disabled:opacity-40"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Snapshot</span>
        </button>

        {lastClip && (
          <button
            type="button"
            onClick={onDownloadLast}
            className="inline-flex items-center gap-1.5 rounded border border-[#2563eb] bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-[#2563eb]"
          >
            <Download className="h-3.5 w-3.5" />
            Export ({lastClip.durationSeconds}s)
          </button>
        )}
      </div>

      {/* Right: Provider Selector & Start/Stop */}
      <div className="flex items-center gap-2">
        <select
          id="morph-provider-select"
          name="morphProvider"
          value={providerId}
          onChange={(e) => onProviderChange(e.target.value as ProviderId)}
          disabled={isLive || isConnecting}
          aria-label="Morph Provider"
          className="rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs text-[#111111] outline-none disabled:opacity-50"
        >
          <option value="decart">Live AI (Decart)</option>
          <option value="mediapipe-fit">AR Body/Face Fit (Local Free)</option>
          <option value="local-shader">Preview only, no clothing</option>
        </select>

        {isLive || isConnecting ? (
          <button
            type="button"
            onClick={onStopSession}
            className="inline-flex items-center gap-1.5 rounded bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            <Square className="h-3 w-3 fill-current" />
            {isConnecting ? "Cancel" : "Stop"}
          </button>
        ) : (
          <button
            type="button"
            disabled={!hasInput}
            onClick={onStartSession}
            className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-40"
          >
            <Play className="h-3 w-3 fill-current" />
            Start Live
          </button>
        )}
      </div>
    </div>
  );
}
