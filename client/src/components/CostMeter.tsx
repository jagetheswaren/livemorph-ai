import { DECART_MODEL_CATALOG } from "@livemorph/shared";
import { ShieldCheck, Gauge } from "lucide-react";
import { useStudioStore } from "../store/studio";

export function CostMeter() {
  const {
    providerId,
    modelId,
    sessionStatus,
    sessionElapsedSeconds,
    sessionCapSeconds,
    sessionCostUsd,
  } = useStudioStore();

  const modelMeta =
    DECART_MODEL_CATALOG.find((m) => m.id === modelId) ?? DECART_MODEL_CATALOG[0];

  const isDecart = providerId === "decart";
  const pct = Math.min(
    100,
    Math.round((sessionElapsedSeconds / Math.max(1, sessionCapSeconds)) * 100)
  );

  const mm = String(Math.floor(sessionElapsedSeconds / 60)).padStart(2, "0");
  const ss = String(sessionElapsedSeconds % 60).padStart(2, "0");

  return (
    <div className="rounded border border-[#e4e4e7] bg-white p-2.5 text-[#111111]">
      <div className="flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-1.5 font-semibold">
          {isDecart ? (
            <Gauge className="h-3.5 w-3.5 text-[#2563eb]" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          )}
          <span>{isDecart ? "Cost Guard" : "Preview only, no clothing"}</span>
        </div>
        <span className="font-mono-tech text-[#111111]">
          {mm}:{ss} · {isDecart ? `$${sessionCostUsd.toFixed(2)}` : "$0.00"}
        </span>
      </div>

      {isDecart ? (
        <>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-[#e4e4e7]">
            <div
              className={`h-full transition-all duration-300 ${
                pct > 80 ? "bg-amber-500" : "bg-[#2563eb]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#52525b]">
            <span>
              ~{modelMeta.creditsPerSecond} cr/s (${(modelMeta.costPerSecondUsd * 60).toFixed(2)}/min)
            </span>
            <span>
              {sessionStatus === "live"
                ? `Auto-stop at ${sessionCapSeconds}s`
                : `Hard cap ${sessionCapSeconds}s`}
            </span>
          </div>
        </>
      ) : (
        <p className="mt-1 text-[10px] text-[#52525b]">
          Local WebGL shader preview. Zero API credits spent.
        </p>
      )}
    </div>
  );
}
