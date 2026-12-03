import { useCallback, useEffect, useRef, useState } from "react";

export interface RecordedClip {
  id: string;
  url: string;
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
  createdAt: number;
  label: string;
}

function getSupportedMimeType(): string {
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

export function useRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastClip, setLastClip] = useState<RecordedClip | null>(null);
  const [clips, setClips] = useState<RecordedClip[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRollingReady, setIsRollingReady] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Rolling 10s capture state (restarts clean segments every 10s so output always has valid headers)
  const rollingRecorderRef = useRef<MediaRecorder | null>(null);
  const rollingChunksRef = useRef<Blob[]>([]);
  const lastCompletedRollingBlobRef = useRef<{ blob: Blob; duration: number; mimeType: string } | null>(null);
  const rollingCycleTimerRef = useRef<number | null>(null);
  const rollingStartRef = useRef<number>(0);
  const rollingStreamRef = useRef<MediaStream | null>(null);

  const registerClip = useCallback((blob: Blob, mimeType: string, durationSeconds: number, label: string) => {
    const url = URL.createObjectURL(blob);
    const clip: RecordedClip = {
      id: `clip-${Date.now()}`,
      url,
      blob,
      mimeType,
      durationSeconds,
      createdAt: Date.now(),
      label,
    };
    setLastClip(clip);
    setClips((prev) => [clip, ...prev].slice(0, 12));
    return clip;
  }, []);

  const startRecording = useCallback(
    (stream: MediaStream | null) => {
      if (!stream) {
        setError("No transformed output stream available to record.");
        return;
      }
      if (typeof MediaRecorder === "undefined") {
        setError("MediaRecorder API is not supported in this browser.");
        return;
      }
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        return;
      }

      setError(null);
      chunksRef.current = [];
      const mimeType = getSupportedMimeType();

      try {
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunksRef.current.push(e.data);
          }
        };

        recorder.onstop = () => {
          const duration = Math.max(1, Math.round((performance.now() - startTimeRef.current) / 1000));
          const finalType = recorder.mimeType || mimeType || "video/webm";
          const blob = new Blob(chunksRef.current, { type: finalType });
          if (blob.size > 0) {
            registerClip(blob, finalType, duration, "Studio Recording");
          }
          setIsRecording(false);
          setElapsedSeconds(0);
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
        };

        recorder.start(250);
        recorderRef.current = recorder;
        startTimeRef.current = performance.now();
        setIsRecording(true);
        setElapsedSeconds(0);

        timerRef.current = window.setInterval(() => {
          setElapsedSeconds(Math.floor((performance.now() - startTimeRef.current) / 1000));
        }, 500);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to start recording.");
      }
    },
    [registerClip]
  );

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  // Rolling 10s buffer lifecycle
  const stopRollingBuffer = useCallback(() => {
    if (rollingCycleTimerRef.current) {
      window.clearInterval(rollingCycleTimerRef.current);
      rollingCycleTimerRef.current = null;
    }
    if (rollingRecorderRef.current && rollingRecorderRef.current.state !== "inactive") {
      rollingRecorderRef.current.onstop = null;
      rollingRecorderRef.current.stop();
    }
    rollingRecorderRef.current = null;
    rollingStreamRef.current = null;
    lastCompletedRollingBlobRef.current = null;
    setIsRollingReady(false);
  }, []);

  const startRollingCycle = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") return;
    const mimeType = getSupportedMimeType();
    const chunks: Blob[] = [];
    rollingChunksRef.current = chunks;
    rollingStartRef.current = performance.now();

    try {
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 })
        : new MediaRecorder(stream);

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      rec.onstop = () => {
        const finalType = rec.mimeType || mimeType || "video/webm";
        const blob = new Blob(chunks, { type: finalType });
        const dur = Math.max(1, Math.round((performance.now() - rollingStartRef.current) / 1000));
        if (blob.size > 0) {
          lastCompletedRollingBlobRef.current = { blob, duration: dur, mimeType: finalType };
        }
      };

      rec.start(500);
      rollingRecorderRef.current = rec;
      setIsRollingReady(true);
    } catch {
      setIsRollingReady(false);
    }
  }, []);

  const attachRollingBuffer = useCallback(
    (stream: MediaStream | null) => {
      stopRollingBuffer();
      if (!stream) return;
      rollingStreamRef.current = stream;
      startRollingCycle(stream);

      rollingCycleTimerRef.current = window.setInterval(() => {
        if (!rollingStreamRef.current) return;
        if (rollingRecorderRef.current && rollingRecorderRef.current.state !== "inactive") {
          rollingRecorderRef.current.stop();
        }
        startRollingCycle(rollingStreamRef.current);
      }, 10_000);
    },
    [startRollingCycle, stopRollingBuffer]
  );

  const captureMoment10s = useCallback(async (): Promise<RecordedClip | null> => {
    const activeRec = rollingRecorderRef.current;
    const elapsed = (performance.now() - rollingStartRef.current) / 1000;

    if (activeRec && activeRec.state !== "inactive" && elapsed >= 2.0) {
      return new Promise((resolve) => {
        const chunks = rollingChunksRef.current;
        const mimeType = activeRec.mimeType || "video/webm";
        activeRec.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          const dur = Math.max(1, Math.round((performance.now() - rollingStartRef.current) / 1000));
          let clip: RecordedClip | null = null;
          if (blob.size > 0) {
            clip = registerClip(blob, mimeType, dur, `Moment (${dur}s)`);
          }
          if (rollingStreamRef.current) {
            startRollingCycle(rollingStreamRef.current);
          }
          resolve(clip);
        };
        activeRec.stop();
      });
    }

    if (lastCompletedRollingBlobRef.current) {
      const { blob, duration, mimeType } = lastCompletedRollingBlobRef.current;
      return registerClip(blob, mimeType, duration, `Moment (${duration}s)`);
    }

    setError("Moment buffer needs at least 2 seconds of live output.");
    return null;
  }, [registerClip, startRollingCycle]);

  const downloadClip = useCallback((clip: RecordedClip) => {
    const ext = clip.mimeType.includes("mp4") ? "mp4" : "webm";
    const a = document.createElement("a");
    a.href = clip.url;
    a.download = `livemorph-${clip.id}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const captureScreenshot = useCallback((videoEl: HTMLVideoElement | null) => {
    if (!videoEl || videoEl.readyState < 2) {
      setError("Transformed video is not ready for a still capture.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = videoEl.videoWidth || 1280;
    canvas.height = videoEl.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `livemorph-still-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopRollingBuffer();
    };
  }, [stopRollingBuffer]);

  return {
    isRecording,
    elapsedSeconds,
    lastClip,
    clips,
    error,
    isRollingReady,
    startRecording,
    stopRecording,
    attachRollingBuffer,
    stopRollingBuffer,
    captureMoment10s,
    downloadClip,
    captureScreenshot,
  };
}
