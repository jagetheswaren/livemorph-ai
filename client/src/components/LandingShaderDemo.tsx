import { useEffect, useRef, useState } from "react";
import { BUILTIN_PRESETS, resolvePrompt, resolveShaderParams } from "@livemorph/shared";
import { localShaderProvider } from "../providers/localShader";
import type { MorphSession } from "../providers/types";

const DEMO_PRESETS = BUILTIN_PRESETS.slice(0, 4);

export function LandingShaderDemo() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [split, setSplit] = useState(52);
  const srcVideoRef = useRef<HTMLVideoElement | null>(null);
  const outVideoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<MorphSession | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let active = true;
    const start = performance.now();

    const drawSource = () => {
      if (!active) return;
      const t = (performance.now() - start) / 1000;

      // Clean procedural creative-studio backdrop & kinetic subject lighting
      const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      bg.addColorStop(0, "#101422");
      bg.addColorStop(0.5, "#1b2438");
      bg.addColorStop(1, "#0b0e17");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Soft studio key-light orbs
      for (let i = 0; i < 4; i++) {
        const x = 320 + Math.cos(t * 0.7 + i * 1.6) * 165;
        const y = 180 + Math.sin(t * 0.9 + i * 1.3) * 85;
        const rad = 70 + i * 18;
        const g = ctx.createRadialGradient(x, y, 4, x, y, rad);
        g.addColorStop(0, i % 2 === 0 ? "rgba(96,165,250,0.85)" : "rgba(192,132,252,0.8)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stylized studio subject silhouette & rim outline
      ctx.fillStyle = "#d4d4d8";
      ctx.beginPath();
      ctx.arc(320, 145 + Math.sin(t * 1.4) * 4, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(320, 265 + Math.sin(t * 1.4) * 4, 88, 72, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Crisp reference grid lines
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      for (let x = 80; x < canvas.width; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }

      raf = requestAnimationFrame(drawSource);
    };

    drawSource();

    const stream = canvas.captureStream(24);
    if (srcVideoRef.current) {
      srcVideoRef.current.srcObject = stream;
    }

    const preset = DEMO_PRESETS[0];
    localShaderProvider
      .connect(stream, {
        modelId: "webgl-preview",
        initialLook: {
          prompt: resolvePrompt(preset.stack),
          enhance: false,
          intensity: 0.85,
          shaderParams: resolveShaderParams(preset.stack),
        },
      })
      .then((session) => {
        if (!active) {
          session.stop();
          return;
        }
        sessionRef.current = session;
        if (outVideoRef.current) {
          outVideoRef.current.srcObject = session.output;
        }
      })
      .catch(() => {
        // Fallback if WebGL unavailable in headless environments
      });

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      sessionRef.current?.stop();
      stream.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  useEffect(() => {
    const preset = DEMO_PRESETS[selectedIdx];
    if (!preset || !sessionRef.current) return;
    void sessionRef.current.setLook({
      prompt: resolvePrompt(preset.stack),
      enhance: false,
      intensity: 0.85,
      shaderParams: resolveShaderParams(preset.stack),
    });
  }, [selectedIdx]);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = Math.min(95, Math.max(5, ((e.clientX - rect.left) / rect.width) * 100));
    setSplit(Math.round(pct));
  };

  return (
    <div className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {DEMO_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                selectedIdx === idx
                  ? "border-sky-400/50 bg-sky-500/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {preset.category}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono-tech text-zinc-500">
          Interactive WebGL Shader Preview · Drag divider
        </span>
      </div>

      <div
        ref={containerRef}
        onPointerMove={handleMove}
        className="relative h-56 sm:h-72 w-full overflow-hidden rounded-xl border border-white/[0.07] bg-black select-none touch-none"
      >
        <video
          ref={outVideoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />

        <div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <video
            ref={srcVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
        </div>

        <div
          className="absolute inset-y-0 z-10 w-0.5 bg-white/80 shadow-[0_0_12px_rgba(56,189,248,0.6)] cursor-ew-resize"
          style={{ left: `${split}%` }}
          onPointerDown={(e) => {
            (e.currentTarget.parentElement as HTMLElement)?.setPointerCapture(e.pointerId);
          }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-zinc-950/90 text-[10px] font-mono-tech text-white">
            ↔
          </div>
        </div>

        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-300 border border-white/10">
          Source Feed
        </span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-sky-300 border border-sky-500/30">
          {DEMO_PRESETS[selectedIdx].name}
        </span>
      </div>
    </div>
  );
}
