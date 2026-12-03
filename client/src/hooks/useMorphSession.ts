import { useCallback, useEffect, useRef, useState } from "react";
import { DECART_MODEL_CATALOG } from "@livemorph/shared";
import { getProvider } from "../providers/router";
import type { MorphSession } from "../providers/types";
import { useStudioStore } from "../store/studio";

export function useMorphSession() {
  const [outputStream, setOutputStream] = useState<MediaStream | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const sessionRef = useRef<MorphSession | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const capTimerRef = useRef<number | null>(null);

  const {
    providerId,
    modelId,
    mirror,
    sessionCapSeconds,
    getResolvedLook,
    setSessionStatus,
    setConnectionQuality,
    setSessionTick,
    setSessionCapSeconds,
  } = useStudioStore();

  const clearTimers = useCallback(() => {
    if (tickTimerRef.current) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (capTimerRef.current) {
      window.clearTimeout(capTimerRef.current);
      capTimerRef.current = null;
    }
  }, []);

  const stopSession = useCallback(() => {
    clearTimers();
    if (sessionRef.current) {
      sessionRef.current.stop();
      sessionRef.current = null;
    }
    setOutputStream(null);
    setConnectionQuality(null);
    setSessionStatus(
      "idle",
      providerId === "decart"
        ? "Live AI session stopped."
        : "Preview Mode stopped."
    );
  }, [clearTimers, providerId, setSessionStatus]);

  const startSession = useCallback(
    async (inputStream: MediaStream) => {
      stopSession();
      setSessionError(null);
      setSessionTick(0, 0);

      const provider = getProvider(providerId);
      const look = getResolvedLook();
      const modelMeta =
        DECART_MODEL_CATALOG.find((m) => m.id === modelId) ?? DECART_MODEL_CATALOG[0];

      try {
        const session = await provider.connect(inputStream, {
          modelId,
          initialLook: look,
          mirror,
          requestedSeconds: sessionCapSeconds,
          onStatusChange: (status, detail) => {
            setSessionStatus(status, detail);
          },
          onConnectionQuality: (q) => {
            setConnectionQuality(q);
          },
          onError: (err) => {
            setSessionError(err.message);
          },
          onExpiresAt: (expiresAtMs, allowedSeconds) => {
            setSessionCapSeconds(allowedSeconds);
            const msUntilCap = Math.max(1000, expiresAtMs - Date.now());
            capTimerRef.current = window.setTimeout(() => {
              stopSession();
              setSessionStatus(
                "disconnected",
                `Session reached ${allowedSeconds}s Cost Guard limit and stopped automatically.`
              );
            }, msUntilCap);
          },
        });

        sessionRef.current = session;
        setOutputStream(session.output);

        const startedAt = Date.now();
        tickTimerRef.current = window.setInterval(() => {
          const elapsed = Math.floor((Date.now() - startedAt) / 1000);
          const cost =
            provider.id === "decart" ? elapsed * modelMeta.costPerSecondUsd : 0;
          setSessionTick(elapsed, cost);
        }, 1000);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to start morph session.";
        setSessionError(msg);
        setSessionStatus("error", msg);
      }
    },
    [
      getResolvedLook,
      mirror,
      modelId,
      providerId,
      sessionCapSeconds,
      setSessionCapSeconds,
      setSessionStatus,
      setSessionTick,
      stopSession,
    ]
  );

  const applyCurrentLook = useCallback(async () => {
    if (!sessionRef.current) return;
    try {
      const look = getResolvedLook();
      await sessionRef.current.setLook(look);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : "Failed to update live look."
      );
    }
  }, [getResolvedLook]);

  useEffect(() => {
    return () => {
      clearTimers();
      sessionRef.current?.stop();
    };
  }, [clearTimers]);

  return {
    outputStream,
    sessionError,
    setSessionError,
    startSession,
    stopSession,
    applyCurrentLook,
    isLive: Boolean(sessionRef.current && outputStream),
  };
}
