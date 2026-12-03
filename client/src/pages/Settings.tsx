import { useEffect } from "react";
import { DECART_MODEL_CATALOG } from "@livemorph/shared";
import { CheckCircle2, AlertTriangle, Cpu, Database, KeyRound } from "lucide-react";
import { fetchServerStatus } from "../services/api";
import { useStudioStore } from "../store/studio";

export function Settings() {
  const { serverStatus, setServerStatus, modelId, setModelId, providerId, setProviderId } =
    useStudioStore();

  useEffect(() => {
    fetchServerStatus()
      .then((res) => setServerStatus(res))
      .catch(() => setServerStatus(null));
  }, [setServerStatus]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-[#111111]">
      <div className="border-b border-[#e4e4e7] pb-4">
        <h1 className="text-xl font-semibold tracking-tight">Settings & Server Status</h1>
        <p className="mt-1 text-xs text-[#52525b]">
          Live backend diagnostics, default Decart model selection, and environment configuration.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatusTile
          icon={<KeyRound className="h-4 w-4 text-[#2563eb]" />}
          title="Decart Live AI"
          active={Boolean(serverStatus?.decartConfigured)}
          activeText="DECART_API_KEY configured"
          inactiveText="Not configured (Preview only, no clothing)"
        />
        <StatusTile
          icon={<Cpu className="h-4 w-4 text-[#111111]" />}
          title="Director LLM"
          active={Boolean(serverStatus?.llmConfigured)}
          activeText="External LLM connected"
          inactiveText="Rule-based fallback active"
        />
        <StatusTile
          icon={<Database className="h-4 w-4 text-emerald-600" />}
          title="MongoDB Persistence"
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
              onChange={(e) => setProviderId(e.target.value as "decart" | "local-shader")}
              className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="decart">Live AI (Decart Try-On / Lucy)</option>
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
        <h2 className="text-sm font-semibold">Backend Environment Configuration</h2>
        <p className="mt-1 text-xs text-[#52525b]">
          Permanent API keys live strictly in <code className="font-mono-tech">server/.env</code>. The browser only ever receives short-lived tokens from <code className="font-mono-tech">/api/session</code>.
        </p>
        <pre className="mt-3 overflow-x-auto rounded border border-[#e4e4e7] bg-white p-3 text-[11px] font-mono-tech text-[#111111]">
{`PORT=5001
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/livemorph
JWT_SECRET=replace-with-strong-secret
DECART_API_KEY=your_decart_api_key
MAX_SESSION_SECONDS=120
DAILY_BUDGET_SECONDS=600`}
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
