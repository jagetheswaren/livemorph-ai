import { useEffect, useRef, useState } from "react";

export type AutoConnectStatus = "disabled" | "waiting" | "live" | "paused";

interface UsePersonDetectorOptions {
  enabled: boolean;
  stream: MediaStream | null;
  isLive: boolean;
  onEnterFrame: () => void;
  onLeaveFrame: () => void;
}

interface FaceDetectorLike {
  detect(input: HTMLVideoElement): Promise<Array<unknown>>;
}

/**
 * Lightweight client-side person presence detector.
 * Uses native FaceDetector when available, or frame-center motion & foreground
 * contrast fallback so auto-connect never burns paid credits on an empty chair.
 */
export function usePersonDetector({
  enabled,
  stream,
  isLive,
  onEnterFrame,
  onLeaveFrame,
}: UsePersonDetectorOptions) {
  const [status, setStatus] = useState<AutoConnectStatus>("disabled");
  const enterStreakRef = useRef(0);
  const emptyStreakRef = useRef(0);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  useEffect(() => {
    if (!enabled || !stream) {
      enterStreakRef.current = 0;
      emptyStreakRef.current = 0;
      prevFrameRef.current = null;
      setStatus(enabled ? "waiting" : "disabled");
      return;
    }

    setStatus(isLive ? "live" : "waiting");

    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    void video.play().catch(() => {});

    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const FaceDet = (window as unknown as { FaceDetector?: new () => FaceDetectorLike })
      .FaceDetector;
    const faceDetector = FaceDet ? new FaceDet() : null;

    const timer = window.setInterval(async () => {
      if (video.readyState < 2 || !ctx) return;

      let present = false;

      if (faceDetector) {
        try {
          const faces = await faceDetector.detect(video);
          present = faces.length > 0;
        } catch {
          present = false;
        }
      }

      if (!present) {
        ctx.drawImage(video, 0, 0, 64, 36);
        const curr = ctx.getImageData(0, 0, 64, 36).data;
        if (prevFrameRef.current) {
          let diffSum = 0;
          // Sample central torso/face region
          for (let y = 4; y < 32; y++) {
            for (let x = 16; x < 48; x++) {
              const i = (y * 64 + x) * 4;
              diffSum += Math.abs(curr[i] - prevFrameRef.current[i]);
            }
          }
          const avgDiff = diffSum / (28 * 32);
          present = avgDiff > 3.5;
        }
        prevFrameRef.current = new Uint8ClampedArray(curr);
      }

      if (present) {
        enterStreakRef.current += 1;
        emptyStreakRef.current = 0;
        if (!isLive && enterStreakRef.current >= 4) {
          setStatus("live");
          onEnterFrame();
        }
      } else {
        enterStreakRef.current = 0;
        emptyStreakRef.current += 1;
        if (isLive && emptyStreakRef.current >= 20) {
          setStatus("paused");
          onLeaveFrame();
        }
      }
    }, 500);

    return () => {
      window.clearInterval(timer);
      video.srcObject = null;
    };
  }, [enabled, stream, isLive, onEnterFrame, onLeaveFrame]);

  return { status };
}
