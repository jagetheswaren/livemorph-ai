import { useCallback, useEffect, useRef, useState } from "react";

export type InputSourceType = "camera" | "screen" | "video";

export interface CameraState {
  stream: MediaStream | null;
  sourceType: InputSourceType;
  isActive: boolean;
  isLoading: boolean;
  error: string | null;
  facingMode: "user" | "environment";
  uploadedFileName: string | null;
}

export function useCamera() {
  const [state, setState] = useState<CameraState>({
    stream: null,
    sourceType: "camera",
    isActive: false,
    isLoading: false,
    error: null,
    facingMode: "user",
    uploadedFileName: null,
  });

  const streamRef = useRef<MediaStream | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const cleanupCurrentInput = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoElementRef.current) {
      videoElementRef.current.pause();
      videoElementRef.current.src = "";
      videoElementRef.current.load();
      videoElementRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (facing: "user" | "environment" = state.facingMode) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setState((s) => ({
          ...s,
          isLoading: false,
          error: "Camera API (navigator.mediaDevices.getUserMedia) is not supported in this browser or requires HTTPS/localhost.",
        }));
        return null;
      }

      cleanupCurrentInput();
      setState((s) => ({ ...s, isLoading: true, error: null, sourceType: "camera" }));

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 30 },
            facingMode: facing,
          },
          audio: false,
        });

        streamRef.current = stream;
        setState({
          stream,
          sourceType: "camera",
          isActive: true,
          isLoading: false,
          error: null,
          facingMode: facing,
          uploadedFileName: null,
        });
        return stream;
      } catch (err) {
        const message = formatMediaError(err);
        setState((s) => ({
          ...s,
          stream: null,
          isActive: false,
          isLoading: false,
          error: message,
        }));
        return null;
      }
    },
    [cleanupCurrentInput, state.facingMode]
  );

  const startScreenCapture = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setState((s) => ({
        ...s,
        error: "Screen capture is not supported in this browser.",
      }));
      return null;
    }

    cleanupCurrentInput();
    setState((s) => ({ ...s, isLoading: true, error: null, sourceType: "screen" }));

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: false,
      });

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          cleanupCurrentInput();
          setState((s) => ({
            ...s,
            stream: null,
            isActive: false,
          }));
        };
      }

      streamRef.current = stream;
      setState((s) => ({
        ...s,
        stream,
        sourceType: "screen",
        isActive: true,
        isLoading: false,
        error: null,
        uploadedFileName: null,
      }));
      return stream;
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Screen capture permission was cancelled."
          : formatMediaError(err);
      setState((s) => ({
        ...s,
        stream: null,
        isActive: false,
        isLoading: false,
        error: message,
      }));
      return null;
    }
  }, [cleanupCurrentInput]);

  const startUploadedVideo = useCallback(
    async (file: File) => {
      const maxBytes = 150 * 1024 * 1024;
      if (file.size > maxBytes) {
        setState((s) => ({ ...s, error: "Video file must be under 150 MB." }));
        return null;
      }
      if (!file.type.startsWith("video/")) {
        setState((s) => ({ ...s, error: "Please select a valid video file (MP4, WebM, MOV)." }));
        return null;
      }

      cleanupCurrentInput();
      setState((s) => ({ ...s, isLoading: true, error: null, sourceType: "video" }));

      try {
        const url = URL.createObjectURL(file);
        objectUrlRef.current = url;
        const vid = document.createElement("video");
        vid.src = url;
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.crossOrigin = "anonymous";
        videoElementRef.current = vid;

        await new Promise<void>((resolve, reject) => {
          vid.onloadeddata = () => {
            vid.play().then(() => resolve()).catch(reject);
          };
          vid.onerror = () => reject(new Error("Could not decode the selected video file."));
        });

        const captureFn =
          (vid as HTMLVideoElement & { captureStream?: (fps?: number) => MediaStream }).captureStream ??
          (vid as HTMLVideoElement & { mozCaptureStream?: (fps?: number) => MediaStream }).mozCaptureStream;

        if (!captureFn) {
          throw new Error("Video stream capture is not supported in this browser.");
        }

        const stream = captureFn.call(vid, 30);
        streamRef.current = stream;
        setState((s) => ({
          ...s,
          stream,
          sourceType: "video",
          isActive: true,
          isLoading: false,
          error: null,
          uploadedFileName: file.name,
        }));
        return stream;
      } catch (err) {
        cleanupCurrentInput();
        setState((s) => ({
          ...s,
          stream: null,
          isActive: false,
          isLoading: false,
          error: err instanceof Error ? err.message : "Failed to load uploaded video.",
        }));
        return null;
      }
    },
    [cleanupCurrentInput]
  );

  const toggleFacingMode = useCallback(async () => {
    const next = state.facingMode === "user" ? "environment" : "user";
    return startCamera(next);
  }, [startCamera, state.facingMode]);

  const stopInput = useCallback(() => {
    cleanupCurrentInput();
    setState((s) => ({
      ...s,
      stream: null,
      isActive: false,
      isLoading: false,
      uploadedFileName: null,
    }));
  }, [cleanupCurrentInput]);

  useEffect(() => {
    return () => {
      cleanupCurrentInput();
    };
  }, [cleanupCurrentInput]);

  return {
    ...state,
    startCamera,
    startScreenCapture,
    startUploadedVideo,
    toggleFacingMode,
    stopInput,
  };
}

function formatMediaError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      return "Camera access was denied. Allow camera permissions in your browser address bar and retry.";
    }
    if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      return "No camera device found. Connect a webcam or switch to Screen / Video Upload input.";
    }
    if (err.name === "NotReadableError" || err.name === "TrackStartError") {
      return "Camera is currently in use by another application.";
    }
  }
  return err instanceof Error ? err.message : "Unable to access media input.";
}
