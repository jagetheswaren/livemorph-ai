import { useEffect } from "react";
import { DECART_MODEL_CATALOG } from "@livemorph/shared";
import { CheckCircle2, AlertTriangle, Cpu, Database, KeyRound, Camera } from "lucide-react";
import { fetchServerStatus } from "../services/api";
import { useStudioStore } from "../store/studio";
import type { ProviderId } from "../providers/types";

export function Settings() {
  const { serverStatus, setServerStatus, modelId, setModelId, providerId, setProviderId } =
    useStudioStore();

  useEffect(() => {
    fetchServerStatus()
      .then((res) => setServerStatus(res))
      .catch(() => setServerStatus(null));
  }, [setServerStatus]);

  const anyCloudPhotoConfigured = Boolean(
    serverStatus?.falConfigured ||
      serverStatus?.replicateConfigured ||
      serverStatus?.hfConfigured
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-[#111111]">
      <div className="border-b border-[#e4e4e7] pb-4">
        <h1 className="text-xl font-semibold tracking-tight">Settings & Provider Status</h1>
        <p className="mt-1 text-xs text-[#52525b]">
          Choose between Decart Live AI, zero-key MediaPipe AR Body/Face Fit, or Snapshot AI Photo Fit (fal.ai / Replicate / Hugging Face).
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatusTile
          icon={<KeyRound className="h-4 w-4 text-[#2563eb]" />}
          title="Decart Live AI"
          active={Boolean(serverStatus?.decartConfigured)}
          activeText="DECART_API_KEY configured"
          inactiveText="Not configured"
        />
        <StatusTile
          icon={<Camera className="h-4 w-4 text-emerald-600" />}
          title="Local AR Try-On"
          active={true}
          activeText="MediaPipe Pose/Face Fit ready (Free)"
          inactiveText="Unavailable"
        />
        <StatusTile
          icon={<Cpu className="h-4 w-4 text-[#111111]" />}
          title="Photo Fit AI"
          active={anyCloudPhotoConfigured}
          activeText={
            serverStatus?.falConfigured
              ? "fal.ai FASHN v1.6 active"
              : serverStatus?.replicateConfigured
              ? "Replicate IDM-VTON active"
              : "HF token configured"
          }
          inactiveText="Public HF Space fallback (or set FAL_KEY)"
        />
        <StatusTile
          icon={<Database className="h-4 w-4 text-emerald-600" />}
          title="MongoDB"
          active={Boolean(serverStatus?.mongoConnected)}
          activeText="Connected to MongoDB"
          inactiveText="In-memory store active"
        />
      </div>

      <div className="mt-6 rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
        <h2 className="text-sm font-semibold">Default Provider & Model</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="settings-default-engine" className="block text-xs text-[#52525b] mb-1">
              Default Engine
            </label>
            <select
              id="settings-default-engine"
              name="defaultEngine"
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as ProviderId)}
              className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="decart">Live AI (Decart Try-On / Lucy)</option>
              <option value="mediapipe-fit">AR Body/Face Fit (Local MediaPipe, Free)</option>
              <option value="local-shader">Preview only, no clothing (WebGL)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-default-model" className="block text-xs text-[#52525b] mb-1">
              Default Decart Model
            </label>
            <select
              id="settings-default-model"
              name="defaultModel"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
            >
              {DECART_MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.creditsPerSecond} cr/s · {m.width}×{m.height}@{m.defaultFps}fps)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
        <h2 className="text-sm font-semibold">Server Environment Variables (`server/.env`)</h2>
        <p className="mt-1 text-xs text-[#52525b]">
          Add whichever AI provider key you prefer — permanent keys stay strictly on the Express backend:
        </p>
        <pre className="mt-3 overflow-x-auto rounded border border-[#e4e4e7] bg-white p-3 text-[11px] font-mono-tech text-[#111111]">
{`PORT=5001
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/livemorph
JWT_SECRET=replace-with-strong-secret

# Pick one or more AI providers:
DECART_API_KEY=          # Real-time WebRTC video try-on & restyle
FAL_KEY=                 # Snapshot AI Photo Fit (fal-ai/fashn/tryon/v1.6)
REPLICATE_API_TOKEN=     # Snapshot AI Photo Fit (IDM-VTON)
HF_TOKEN=                # Optional Hugging Face Space quota token`}
        </pre>
      </div>
    </div>
  );
}

function StatusTile({
  icon,
  title,
  active,
  activeText,
  inactiveText,
}: {
  icon: React.ReactNode;
  title: string;
  active: boolean;
  activeText: string;
  inactiveText: string;
}) {
  return (
    <div className="rounded border border-[#e4e4e7] bg-white p-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold">
          {icon}
          <span>{title}</span>
        </div>
        {active ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-amber-600" />
        )}
      </div>
      <p className="mt-1.5 text-xs text-[#52525b]">{active ? activeText : inactiveText}</p>
    </div>
  );
}
