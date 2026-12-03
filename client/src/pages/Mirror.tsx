import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BUILTIN_GARMENTS, BUILTIN_PRESETS } from "@livemorph/shared";
import { Camera, Smartphone, RefreshCw, Play, Square } from "lucide-react";
import { createMirrorCode, getMirrorEventsUrl } from "../services/api";
import { useCamera } from "../hooks/useCamera";
import { useMorphSession } from "../hooks/useMorphSession";
import { useStudioStore } from "../store/studio";

export function Mirror() {
  const [pairing, setPairing] = useState<{ code: string; expiresAt: number } | null>(null);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [lastCommand, setLastCommand] = useState<string>("Waiting for remote pairing...");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const camera = useCamera();
  const morph = useMorphSession();
  const { setStudioMode, selectGarment, setStack, activeGarment, studioMode } =
    useStudioStore();

  const refreshCode = async () => {
    try {
      const res = await createMirrorCode();
      setPairing(res);
      setRemoteConnected(false);
      setLastCommand("Open /remote on your phone and enter this 6-digit code.");
    } catch {
      setLastCommand("Backend required to generate Mirror pairing code.");
    }
  };

  useEffect(() => {
    void refreshCode();
  }, []);

  useEffect(() => {
    if (!pairing?.code) return;
    const es = new EventSource(getMirrorEventsUrl(pairing.code));
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type: string; payloadId?: string };
        if (msg.type === "connected") {
          setRemoteConnected(true);
        } else if (msg.type === "select-garment" && msg.payloadId) {
          const found = BUILTIN_GARMENTS.find((g) => g.id === msg.payloadId);
          if (found) {
            setStudioMode("wardrobe");
            selectGarment(found);
            setLastCommand(`Remote selected garment: ${found.name}`);
            if (morph.isLive) queueMicrotask(() => void morph.applyCurrentLook());
          }
        } else if (msg.type === "select-preset" && msg.payloadId) {
          const found = BUILTIN_PRESETS.find((p) => p.id === msg.payloadId);
          if (found) {
            setStudioMode("looks");
            setStack(found.stack);
            setLastCommand(`Remote selected look: ${found.name}`);
            if (morph.isLive) queueMicrotask(() => void morph.applyCurrentLook());
          }
        }
      } catch {
        // Ignore malformed SSE frame
      }
    };
    return () => es.close();
  }, [pairing?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = morph.outputStream ?? camera.stream;
    }
  }, [morph.outputStream, camera.stream]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5" style={{ borderColor: "var(--atelier-line)" }}>
        <div>
          <span className="text-xs font-mono-tech uppercase tracking-widest text-[#FF5A3C]">
            Two-Device Digital Mirror
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold">
            Mirror Display Stage
          </h1>
          <p className="mt-1 text-xs atelier-muted">
            Only this mirror screen handles camera & AI streaming. Your phone controls looks & garments remotely with zero token exposure.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/remote"
            className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs hover:border-[#FF5A3C]"
            style={{ borderColor: "var(--atelier-line)" }}
          >
            <Smartphone className="h-3.5 w-3.5 text-[#FF5A3C]" />
            Open Phone Remote
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5">
        <div
          className="relative flex min-h-[440px] items-center justify-center overflow-hidden rounded-[20px] border bg-black"
          style={{ borderColor: "var(--atelier-line)" }}
        >
          {camera.stream ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover -scale-x-100"
            />
          ) : (
            <button
              type="button"
              onClick={() => void camera.startCamera()}
              className="inline-flex items-center gap-2 rounded-full bg-[#FF5A3C] px-6 py-3 text-sm font-semibold text-white"
            >
              <Camera className="h-4 w-4" />
              Start Mirror Camera
            </button>
          )}

          {camera.stream && (
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 rounded-full border border-white/15 bg-black/75 px-4 py-2 text-xs text-[#F4EFE6] backdrop-blur-md">
              <span>
                Mode: <strong className="text-[#FF5A3C] uppercase">{studioMode}</strong>
                {studioMode === "wardrobe" && activeGarment ? ` · ${activeGarment.name}` : ""}
              </span>
              {morph.isLive ? (
                <button
                  type="button"
                  onClick={morph.stopSession}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold text-white"
                >
                  <Square className="h-3 w-3 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => camera.stream && void morph.startSession(camera.stream)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FF5A3C] px-3 py-1 text-xs font-semibold text-white"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Start Live Mirror
                </button>
              )}
            </div>
          )}
        </div>

        <aside
          className="flex flex-col gap-4 rounded-[20px] border p-5"
          style={{
            backgroundColor: "var(--atelier-surface)",
            borderColor: "var(--atelier-line)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Pairing Code (5m TTL)</span>
            <button
              type="button"
              onClick={() => void refreshCode()}
              title="New pairing code"
              className="atelier-muted hover:text-[#FF5A3C]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            className="rounded-2xl border bg-black/40 py-5 text-center font-mono-tech text-3xl font-bold tracking-[0.25em] text-[#FF5A3C]"
            style={{ borderColor: "var(--atelier-line)" }}
          >
            {pairing?.code ?? "------"}
          </div>

          <div className="text-xs atelier-muted">
            Status:{" "}
            <strong className={remoteConnected ? "text-emerald-400" : ""}>
              {remoteConnected ? "Mirror stream active" : "Listening for /remote"}
            </strong>
          </div>

          <p className="rounded-xl border bg-black/25 p-3 text-[11px] atelier-muted" style={{ borderColor: "var(--atelier-line)" }}>
            {lastCommand}
          </p>
        </aside>
      </div>
    </div>
  );
}
