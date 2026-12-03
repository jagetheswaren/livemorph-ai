import { useState } from "react";
import { Layers, Plus, Trash2, Sparkles, Check, Wand2, Loader2 } from "lucide-react";
import { BUILTIN_PRESETS, resolvePrompt, type MorphLayer } from "@livemorph/shared";
import { enhancePromptApi } from "../services/api";
import { useStudioStore } from "../store/studio";

interface MorphStackPanelProps {
  onApplyLook: () => void;
  onSaveRemix: () => void;
  isLive: boolean;
}

const KIND_BADGE: Record<MorphLayer["kind"], string> = {
  base: "bg-blue-50 text-blue-700 border-blue-200",
  mood: "bg-zinc-100 text-zinc-700 border-zinc-300",
  detail: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export function MorphStackPanel({
  onApplyLook,
  onSaveRemix,
  isLive,
}: MorphStackPanelProps) {
  const {
    stack,
    setStack,
    updateLayer,
    addLayer,
    removeLayer,
    enhancePrompt,
    setEnhancePrompt,
  } = useStudioStore();

  const [enhancingIndex, setEnhancingIndex] = useState<number | null>(null);

  const resolvedPrompt = resolvePrompt(stack);
  const availableKinds: MorphLayer["kind"][] = (["base", "mood", "detail"] as const).filter(
    (k) => !stack.layers.some((l) => l.kind === k)
  );

  const handleCopilotEnhance = async (idx: number, layer: MorphLayer) => {
    if (!layer.prompt.trim()) return;
    setEnhancingIndex(idx);
    try {
      const res = await enhancePromptApi({
        prompt: layer.prompt,
        kind: layer.kind,
      });
      updateLayer(idx, { prompt: res.enhancedPrompt });
    } catch {
      // Non-fatal
    } finally {
      setEnhancingIndex(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 text-[#111111]">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#52525b]">
            Quick Looks
          </span>
          <span className="text-[11px] font-mono-tech text-[#52525b]">
            {BUILTIN_PRESETS.length} styles
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {BUILTIN_PRESETS.map((preset) => {
            const active = stack.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setStack(preset.stack)}
                className={`rounded px-2 py-1 text-[11px] font-medium border transition-colors ${
                  active
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#111111]"
                }`}
              >
                {preset.category}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#e4e4e7] pt-3">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[#2563eb]" />
          <span className="text-xs font-semibold">Morph Stack</span>
        </div>
        {stack.layers.length < 3 && (
          <button
            type="button"
            onClick={() => addLayer(availableKinds[0] ?? "detail")}
            className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2 py-0.5 text-[11px] text-[#111111] hover:bg-[#fafafa]"
          >
            <Plus className="h-3 w-3" />
            Add Layer
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {stack.layers.map((layer, idx) => (
          <div
            key={layer.id ?? `${layer.kind}-${idx}`}
            className="rounded border border-[#e4e4e7] bg-white p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                    KIND_BADGE[layer.kind]
                  }`}
                >
                  {layer.kind}
                </span>
                <input
                  id={`layer-label-${idx}`}
                  name={`layerLabel-${idx}`}
                  type="text"
                  value={layer.label}
                  maxLength={60}
                  onChange={(e) => updateLayer(idx, { label: e.target.value })}
                  className="bg-transparent text-xs font-medium text-[#111111] outline-none w-full min-w-0"
                  aria-label="Layer label"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={enhancingIndex === idx || !layer.prompt.trim()}
                  onClick={() => void handleCopilotEnhance(idx, layer)}
                  title="Prompt Copilot"
                  className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-[#fafafa] px-1.5 py-0.5 text-[10px] text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40"
                >
                  {enhancingIndex === idx ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-2.5 w-2.5 text-[#2563eb]" />
                  )}
                  Copilot
                </button>
                {stack.layers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLayer(idx)}
                    title="Remove layer"
                    className="text-[#52525b] hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              id={`layer-prompt-${idx}`}
              name={`layerPrompt-${idx}`}
              rows={2}
              value={layer.prompt}
              maxLength={300}
              onChange={(e) => updateLayer(idx, { prompt: e.target.value })}
              placeholder="Describe visual transformation..."
              className="w-full resize-none rounded border border-[#e4e4e7] bg-[#fafafa] px-2 py-1.5 text-xs text-[#111111] placeholder:text-[#a1a1aa] focus:border-[#2563eb] outline-none"
            />

            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[10px] font-mono-tech text-[#52525b] w-10">
                {Math.round(layer.intensity * 100)}%
              </span>
              <input
                id={`layer-intensity-${idx}`}
                name={`layerIntensity-${idx}`}
                type="range"
                min={0}
                max={100}
                value={Math.round(layer.intensity * 100)}
                onChange={(e) =>
                  updateLayer(idx, { intensity: Number(e.target.value) / 100 })
                }
                className="studio-slider flex-1"
                aria-label={`${layer.label} intensity`}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="rounded border border-[#e4e4e7] bg-white p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-[#52525b]">
            Resolved Prompt
          </span>
          <label htmlFor="enhance-prompt-toggle" className="flex items-center gap-1 text-[10px] text-[#52525b] cursor-pointer">
            <input
              id="enhance-prompt-toggle"
              name="enhancePrompt"
              type="checkbox"
              checked={enhancePrompt}
              onChange={(e) => setEnhancePrompt(e.target.checked)}
              className="accent-[#2563eb]"
            />
            AI Enhance
          </label>
        </div>
        <p className="text-[11px] leading-relaxed text-[#111111] line-clamp-3">
          {resolvedPrompt}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onApplyLook}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded bg-[#2563eb] px-3 py-2 text-xs font-medium text-white hover:bg-[#1d4ed8]"
        >
          <Check className="h-3.5 w-3.5" />
          {isLive ? "Apply Live" : "Set Look"}
        </button>
        <button
          type="button"
          onClick={onSaveRemix}
          title="Save as Remix"
          className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-3 py-2 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#2563eb]" />
          Remix
        </button>
      </div>
    </div>
  );
}
