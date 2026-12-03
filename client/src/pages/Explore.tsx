import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GitFork, Play, Sparkles } from "lucide-react";
import { BUILTIN_PRESETS, type MorphStack } from "@livemorph/shared";
import { fetchRemixes } from "../services/api";
import { useStudioStore, type SavedRemixItem } from "../store/studio";

const CATEGORIES = ["All", "Cinematic", "Anime", "Cyberpunk", "Fantasy", "Sci-Fi", "Studio"] as const;

export function Explore() {
  const navigate = useNavigate();
  const { setStack, remixes, setRemixes } = useStudioStore();
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchRemixes()
      .then((res) => {
        if (active) setRemixes(res.remixes);
      })
      .catch(() => {
        // Non-blocking: built-in presets always work even if backend/DB is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setRemixes]);

  const filteredPresets =
    selectedCategory === "All"
      ? BUILTIN_PRESETS
      : BUILTIN_PRESETS.filter((p) => p.category === selectedCategory);

  const openStackInStudio = (stack: MorphStack, fork = false) => {
    const next: MorphStack = fork
      ? {
          ...structuredClone(stack),
          id: undefined,
          name: `${stack.name} (Remix)`,
          forkedFrom: {
            id: stack.id ?? "preset",
            name: stack.name,
          },
        }
      : structuredClone(stack);

    setStack(next);
    navigate("/studio?mode=looks");
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6" style={{ borderColor: "var(--atelier-line)" }}>
        <div>
          <span className="text-xs font-mono-tech uppercase tracking-widest text-[#FF5A3C]">
            Style Marketplace & Remixes
          </span>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold">
            Explore Visual Looks
          </h1>
          <p className="mt-1 text-xs atelier-muted">
            Launch any curated Morph Stack into the Live Studio, or fork it to create your own lineage.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                selectedCategory === cat
                  ? "border-[#FF5A3C] bg-[#FF5A3C] text-white"
                  : "atelier-border atelier-muted hover:opacity-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Curated Presets */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPresets.map((preset) => (
          <div
            key={preset.id}
            className="flex flex-col justify-between rounded-[20px] border p-5 transition-colors hover:border-[#FF5A3C]/50"
            style={{
              backgroundColor: "var(--atelier-surface)",
              borderColor: "var(--atelier-line)",
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full border px-2.5 py-0.5 text-[10px] font-mono-tech uppercase tracking-wider text-[#FF5A3C]" style={{ borderColor: "var(--atelier-line)" }}>
                  {preset.category}
                </span>
                <span className="text-[11px] font-mono-tech atelier-muted">
                  {preset.recommendedModel}
                </span>
              </div>

              <h2 className="mt-3 font-display text-lg font-semibold">
                {preset.name}
              </h2>
              <p className="mt-1 text-xs leading-relaxed atelier-muted">
                {preset.tagline}
              </p>

              <div className="mt-4 flex flex-col gap-1.5">
                {preset.stack.layers.map((layer, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border bg-black/20 px-2.5 py-1.5 text-[11px]"
                    style={{ borderColor: "var(--atelier-line)" }}
                  >
                    <span className="truncate pr-2">
                      <span className="atelier-muted uppercase mr-1.5">{layer.kind}</span>
                      {layer.label}
                    </span>
                    <span className="font-mono-tech atelier-muted">
                      {Math.round(layer.intensity * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => openStackInStudio(preset.stack, false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FF5A3C] px-3 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Load in Studio
              </button>
              <button
                type="button"
                onClick={() => openStackInStudio(preset.stack, true)}
                title="Fork this stack"
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs hover:border-[#FF5A3C]/50 transition-colors"
                style={{ borderColor: "var(--atelier-line)" }}
              >
                <GitFork className="h-3.5 w-3.5 text-[#FF5A3C]" />
                Fork
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Saved Scene Remixes */}
      <div className="mt-14">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <h2 className="font-display text-xl font-semibold text-white">
              Saved Scene Remixes
            </h2>
          </div>
          {loading && <span className="text-xs text-zinc-500">Loading remixes...</span>}
        </div>

        {remixes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] p-8 text-center text-xs text-zinc-500">
            No custom remixes saved yet. Build a stack in the Studio and click <strong className="text-zinc-300">Remix</strong> to save it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {remixes.map((item: SavedRemixItem) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/[0.08] bg-[#0B0C10] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    {item.stack.forkedFrom && (
                      <span className="inline-flex items-center gap-1 text-violet-300">
                        <GitFork className="h-3 w-3" />
                        from {item.stack.forkedFrom.name}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold text-white">
                    {item.stack.name}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400 line-clamp-2">
                    {item.stack.layers.map((l) => l.prompt).join(" · ")}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStackInStudio(item.stack, false)}
                    className="flex-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors"
                  >
                    Replay
                  </button>
                  <button
                    type="button"
                    onClick={() => openStackInStudio(item.stack, true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 transition-colors"
                  >
                    <GitFork className="h-3 w-3" />
                    Fork
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
