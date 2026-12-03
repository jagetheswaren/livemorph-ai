import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Play, Shirt, Sparkles } from "lucide-react";
import { BUILTIN_GARMENTS } from "@livemorph/shared";
import { LandingShaderDemo } from "../components/LandingShaderDemo";

export function Landing() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      {/* Hero */}
      <section className="border-b" style={{ borderColor: "var(--atelier-line)" }}>
        <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl"
          >
            <div
              className="mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs"
              style={{ borderColor: "var(--atelier-line)" }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF5A3C]" />
              LiveMorph Atelier · Face Restyle & Drag-and-Drop Wardrobe
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.04]">
              Your world & wardrobe,
              <br />
              <span className="italic text-[#FF5A3C]">reimagined live.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed atelier-muted">
              Open your camera, drag any dress or jacket onto yourself, or art-direct your face and room in real time. Powered by Decart Lucy AI with a free local WebGL Preview Mode.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/studio?mode=wardrobe"
                className="inline-flex items-center gap-2 rounded-full bg-[#FF5A3C] px-6 py-3 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
              >
                <Shirt className="h-4 w-4" />
                Try On Wardrobe Live
              </Link>
              <Link
                to="/studio?mode=looks"
                className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium hover:border-[#FF5A3C]/60 transition-colors"
                style={{ borderColor: "var(--atelier-line)" }}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Open Looks Studio
              </Link>
              <Link
                to="/garments"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm atelier-muted hover:text-[#FF5A3C] transition-colors"
              >
                Browse Garments
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.div>

          {/* Interactive Live Compare Stage */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="mt-12 rounded-[20px] border p-4 sm:p-6"
            style={{
              backgroundColor: "var(--atelier-surface)",
              borderColor: "var(--atelier-line)",
            }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-xs atelier-muted"
              style={{ borderColor: "var(--atelier-line)" }}
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#FF5A3C]" />
                <span className="font-mono-tech">LIVE COMPARE STAGE</span>
              </div>
              <span className="font-mono-tech">
                Camera / Video / Screen → Wardrobe or Morph Stack → WebM Export
              </span>
            </div>

            <LandingShaderDemo />

            {/* Garment Film-Strip Teaser */}
            <div className="mt-6 flex items-center justify-between">
              <span className="text-xs font-medium atelier-muted">
                Ready-to-try Atelier pieces (drag onto stage in Studio)
              </span>
              <Link to="/studio?mode=wardrobe" className="text-xs text-[#FF5A3C] hover:underline">
                Try all {BUILTIN_GARMENTS.length} →
              </Link>
            </div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {BUILTIN_GARMENTS.slice(0, 5).map((g) => (
                <Link
                  key={g.id}
                  to="/studio?mode=wardrobe"
                  className="flex w-44 shrink-0 items-center gap-3 rounded-2xl border p-2.5 transition-colors hover:border-[#FF5A3C]/50"
                  style={{ borderColor: "var(--atelier-line)" }}
                >
                  <img
                    src={g.imageDataUrl}
                    alt={g.name}
                    className="h-12 w-10 rounded-lg object-contain bg-black/30 p-1"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{g.name}</div>
                    <div className="truncate text-[10px] atelier-muted">
                      {g.category} · {g.material}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Editorial 3-Step Workflow */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <span className="font-mono-tech text-xs text-[#FF5A3C]">01 · CAPTURE</span>
            <h2 className="mt-2 font-display text-xl font-semibold">
              Camera, Screen, or Video
            </h2>
            <p className="mt-2 text-xs leading-relaxed atelier-muted">
              Open your webcam, mirror a second phone remote, or feed an uploaded clip. Nothing is stored unless you save a creation.
            </p>
          </div>
          <div>
            <span className="font-mono-tech text-xs text-[#FF5A3C]">02 · DIRECT</span>
            <h2 className="mt-2 font-display text-xl font-semibold">
              Drag a Dress or Stack a Look
            </h2>
            <p className="mt-2 text-xs leading-relaxed atelier-muted">
              Drop garments straight onto the stage for live try-on, or combine 3-layer Morph Stacks with the text & voice Director.
            </p>
          </div>
          <div>
            <span className="font-mono-tech text-xs text-[#FF5A3C]">03 · EXPORT</span>
            <h2 className="mt-2 font-display text-xl font-semibold">
              Compare Live & Save Takes
            </h2>
            <p className="mt-2 text-xs leading-relaxed atelier-muted">
              Scrub the split-screen divider, grab the last 10 seconds with one tap, fork Remixes, or embed on any storefront.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t py-8" style={{ borderColor: "var(--atelier-line)" }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs atelier-muted">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#FF5A3C]" />
            <span>LiveMorph Atelier — Privacy-first: live video is never stored by default.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/studio" className="hover:text-[#FF5A3C]">Studio</Link>
            <Link to="/garments" className="hover:text-[#FF5A3C]">Garments</Link>
            <Link to="/mirror" className="hover:text-[#FF5A3C]">Mirror Mode</Link>
            <Link to="/embed" className="hover:text-[#FF5A3C]">Embed</Link>
            <Link to="/settings" className="hover:text-[#FF5A3C]">Settings</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
