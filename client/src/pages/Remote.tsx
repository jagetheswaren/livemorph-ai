import { useState } from "react";
import { BUILTIN_GARMENTS, BUILTIN_PRESETS } from "@livemorph/shared";
import { Smartphone, Send, CheckCircle2 } from "lucide-react";
import { sendMirrorCommand } from "../services/api";

export function Remote() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendCmd = async (
    type: "select-garment" | "select-preset",
    payloadId: string,
    label: string
  ) => {
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit pairing code shown on the Mirror screen.");
      return;
    }
    setError(null);
    try {
      const res = await sendMirrorCommand(code.trim(), { type, payloadId });
      setStatus(`Sent "${label}" to Mirror (${res.deliveredTo} connected)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to deliver command.");
    }
  };

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <div className="flex items-center gap-2 text-[#FF5A3C]">
        <Smartphone className="h-4 w-4" />
        <span className="text-xs font-mono-tech uppercase tracking-widest">Mirror Remote</span>
      </div>
      <h1 className="mt-1 font-display text-2xl font-semibold">
        Control LiveMorph Mirror
      </h1>

      <div className="mt-4">
        <label htmlFor="mirror-code-input" className="block text-xs atelier-muted mb-1.5">
          6-Digit Mirror Pairing Code
        </label>
        <input
          id="mirror-code-input"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className="w-full rounded-2xl border bg-black/30 px-4 py-3 font-mono-tech text-xl tracking-[0.25em] outline-none focus:border-[#FF5A3C]"
          style={{ borderColor: "var(--atelier-line)" }}
        />
      </div>

      {status && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}
      {error && (
        <p className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </p>
      )}

      <div className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-wider atelier-muted">
          Switch Wardrobe Piece
        </h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {BUILTIN_GARMENTS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => void sendCmd("select-garment", g.id, g.name)}
              className="flex items-center gap-2.5 rounded-2xl border p-2.5 text-left hover:border-[#FF5A3C]"
              style={{
                backgroundColor: "var(--atelier-surface)",
                borderColor: "var(--atelier-line)",
              }}
            >
              <img src={g.imageDataUrl} alt={g.name} className="h-10 w-8 object-contain" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold">{g.name}</div>
                <div className="truncate text-[10px] atelier-muted">{g.category}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-wider atelier-muted">
          Switch Visual Look
        </h2>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {BUILTIN_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void sendCmd("select-preset", p.id, p.name)}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs hover:border-[#FF5A3C]"
              style={{
                backgroundColor: "var(--atelier-surface)",
                borderColor: "var(--atelier-line)",
              }}
            >
              <Send className="h-3 w-3 text-[#FF5A3C]" />
              {p.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
