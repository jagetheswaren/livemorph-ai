import { useState } from "react";
import { Copy, Check } from "lucide-react";

export function Embed() {
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedIframe, setCopiedIframe] = useState(false);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-domain.vercel.app";

  const scriptSnippet = `<div data-livemorph-garment="${origin}/logo.svg" data-livemorph-desc="Coral Silk Slip Dress"></div>\n<script async src="${origin}/widget.js"></script>`;
  const iframeSnippet = `<iframe src="${origin}/tryon?widget=1" width="100%" height="680" allow="camera; microphone" style="border:1px solid #e4e4e7;border-radius:4px;" title="LiveMorph Virtual Try-On"></iframe>`;

  const copyText = async (text: string, which: "script" | "iframe") => {
    await navigator.clipboard.writeText(text);
    if (which === "script") {
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } else {
      setCopiedIframe(true);
      window.setTimeout(() => setCopiedIframe(false), 2000);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 text-[#111111]">
      <div className="border-b border-[#e4e4e7] pb-4">
        <h1 className="text-xl font-semibold tracking-tight">Embeddable Try-On Widget</h1>
        <p className="mt-1 text-xs text-[#52525b]">
          Lightweight async script (<code className="font-mono-tech">/widget.js</code>) that inherits host typography, never modifies host CSS, and passes garment URLs to an isolated iframe via origin-validated <code className="font-mono-tech">postMessage</code>.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">1. Async Product-Page Script</span>
            <button
              type="button"
              onClick={() => void copyText(scriptSnippet, "script")}
              className="inline-flex items-center gap-1 rounded bg-[#2563eb] px-2.5 py-1 text-xs font-medium text-white"
            >
              {copiedScript ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedScript ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded border border-[#e4e4e7] bg-white p-3 text-[11px] font-mono-tech text-[#111111]">
            {scriptSnippet}
          </pre>
        </div>

        <div className="rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">2. Direct Isolated Iframe</span>
            <button
              type="button"
              onClick={() => void copyText(iframeSnippet, "iframe")}
              className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1 text-xs font-medium text-[#111111]"
            >
              {copiedIframe ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedIframe ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded border border-[#e4e4e7] bg-white p-3 text-[11px] font-mono-tech text-[#111111]">
            {iframeSnippet}
          </pre>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">Isolated Widget Preview</h2>
        <div className="overflow-hidden rounded border border-[#e4e4e7]">
          <iframe
            src="/tryon?widget=1"
            title="LiveMorph Try-On Widget Preview"
            className="h-[620px] w-full border-0"
            allow="camera; microphone"
          />
        </div>
      </div>
    </div>
  );
}
