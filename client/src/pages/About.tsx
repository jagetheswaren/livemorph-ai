import { Link } from "react-router-dom";

export function About() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-[#111111]">
      <div className="border-b border-[#e4e4e7] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">About LiveMorph Try-On</h1>
        <p className="mt-1.5 text-sm text-[#52525b]">
          A real-time virtual try-on widget and live camera video transformation platform powered by WebRTC and the Decart JavaScript SDK.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
          <h2 className="text-sm font-semibold">How Live Try-On Works</h2>
          <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#52525b] list-decimal list-inside">
            <li>Click <strong>Try on</strong> on any garment to grant browser camera access (<code className="font-mono-tech">getUserMedia</code>).</li>
            <li>Your browser requests a short-lived ephemeral token from <code className="font-mono-tech">POST /api/session</code> (your private key never leaves <code className="font-mono-tech">server/.env</code>).</li>
            <li>WebRTC streams live video directly to Decart (<code className="font-mono-tech">lucy-vton-latest</code>).</li>
            <li>Switching garments calls <code className="font-mono-tech">setImage(blob, &#123; prompt, enhance &#125;)</code> on the open session without reconnecting.</li>
          </ol>
        </div>

        <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
          <h2 className="text-sm font-semibold">Cost Guard & Privacy</h2>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#52525b] list-disc list-inside">
            <li>Every live AI session enforces authentication, per-minute rate limits, a hard duration cap, and a daily budget per user.</li>
            <li>Optional <strong>Auto-connect</strong> pauses sessions when nobody is in frame to avoid wasting metered seconds.</li>
            <li>Live camera video is never stored on the server. Clips are saved only when you explicitly record and download them locally.</li>
            <li>When no Decart key or credits are present, Preview mode runs local WebGL shaders explicitly labeled <strong>Preview only, no clothing</strong>.</li>
          </ul>
        </div>
      </div>

      <div className="mt-6 rounded border border-[#e4e4e7] bg-white p-4">
        <h2 className="text-sm font-semibold">Architecture & Modules</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-3">
            <div className="font-semibold">Shared (@livemorph/shared)</div>
            <p className="mt-1 text-[#52525b]">
              Zod schemas, structured try-on & outfit prompt builders, model catalog, and curated presets.
            </p>
          </div>
          <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-3">
            <div className="font-semibold">Client (@livemorph/client)</div>
            <p className="mt-1 text-[#52525b]">
              React + TypeScript + Vite UI, <code className="font-mono-tech">MorphProvider</code> adapter, garment checker, WebM recorder, and embeddable <code className="font-mono-tech">widget.js</code>.
            </p>
          </div>
          <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-3">
            <div className="font-semibold">Server (@livemorph/server)</div>
            <p className="mt-1 text-[#52525b]">
              Express Session Broker, JWT httpOnly cookie auth, rate limits, usage ledger, video job queue, and MongoDB/in-memory persistence.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 text-xs">
        <Link to="/" className="rounded bg-[#2563eb] px-4 py-2 font-medium text-white hover:bg-[#1d4ed8]">
          Open Try-On
        </Link>
        <Link to="/embed" className="rounded border border-[#e4e4e7] bg-white px-4 py-2 font-medium text-[#111111] hover:bg-[#fafafa]">
          Embed Widget
        </Link>
        <Link to="/studio" className="rounded border border-[#e4e4e7] bg-white px-4 py-2 font-medium text-[#111111] hover:bg-[#fafafa]">
          Advanced Studio (Looks & Director)
        </Link>
      </div>
    </div>
  );
}
