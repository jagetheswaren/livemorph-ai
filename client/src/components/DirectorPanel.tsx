import { useEffect, useRef, useState } from "react";
import {
  Wand2,
  Mic,
  MicOff,
  CheckCircle2,
  X,
  Loader2,
  Eye,
  RotateCcw,
} from "lucide-react";
import { BUILTIN_PRESETS, type MorphStack } from "@livemorph/shared";
import { askDirector } from "../services/api";
import { useStudioStore } from "../store/studio";

interface DirectorPanelProps {
  onApproveStack: (stack: MorphStack) => void;
  onVoiceAction?: (action: "start-recording" | "stop-recording" | "capture-moment") => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function DirectorPanel({ onApproveStack, onVoiceAction }: DirectorPanelProps) {
  const [idea, setIdea] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<{
    stack: MorphStack;
    rationale: string;
    source: "llm" | "rule-engine";
  } | null>(null);

  const [previewSecondsLeft, setPreviewSecondsLeft] = useState<number | null>(null);
  const previousStackRef = useRef<MorphStack | null>(null);
  const previewIntervalRef = useRef<number | null>(null);

  const { modelId, stack, previewStack } = useStudioStore();

  const stopPreviewCountdown = (revert: boolean) => {
    if (previewIntervalRef.current) {
      window.clearInterval(previewIntervalRef.current);
      previewIntervalRef.current = null;
    }
    setPreviewSecondsLeft(null);
    if (revert && previousStackRef.current) {
      previewStack(previousStackRef.current);
      previousStackRef.current = null;
    }
  };

  useEffect(() => {
    if (previewSecondsLeft === 0) {
      stopPreviewCountdown(true);
    }
  }, [previewSecondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (previewIntervalRef.current) {
        window.clearInterval(previewIntervalRef.current);
      }
    };
  }, []);

  const runDirectorProposal = async (rawIdea: string) => {
    const trimmed = rawIdea.trim();
    if (trimmed.length < 2) return;
    setIsLoading(true);
    setError(null);
    stopPreviewCountdown(true);
    try {
      const res = await askDirector({ idea: trimmed, currentModel: modelId });
      setProposal(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Director failed to generate a plan.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await runDirectorProposal(idea);
  };

  const handlePreview5s = () => {
    if (!proposal) return;
    previousStackRef.current = structuredClone(stack);
    previewStack(proposal.stack);
    setPreviewSecondsLeft(5);

    if (previewIntervalRef.current) {
      window.clearInterval(previewIntervalRef.current);
    }
    previewIntervalRef.current = window.setInterval(() => {
      setPreviewSecondsLeft((prev) => {
        if (prev === null || prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
  };

  const handleVoiceCommand = (transcript: string) => {
    const lower = transcript.toLowerCase().trim();

    if (/start recording|record video|begin recording/.test(lower)) {
      onVoiceAction?.("start-recording");
      setVoiceNote(`Voice: "${transcript}" → Started recording`);
      return;
    }
    if (/stop recording|end recording/.test(lower)) {
      onVoiceAction?.("stop-recording");
      setVoiceNote(`Voice: "${transcript}" → Stopped recording`);
      return;
    }
    if (/capture moment|last 10|save moment/.test(lower)) {
      onVoiceAction?.("capture-moment");
      setVoiceNote(`Voice: "${transcript}" → Captured last 10s`);
      return;
    }

    const presetSwitch = BUILTIN_PRESETS.find(
      (p) => lower.includes(p.category.toLowerCase()) || lower.includes(p.name.toLowerCase())
    );
    if (presetSwitch && /^(switch|apply|change|use|go|set)\b/.test(lower)) {
      onApproveStack(presetSwitch.stack);
      setVoiceNote(`Voice: "${transcript}" → Switched to ${presetSwitch.name}`);
      return;
    }

    setIdea(transcript);
    setVoiceNote(`Voice: "${transcript}" → Composing scene...`);
    void runDirectorProposal(transcript);
  };

  const toggleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice recognition is not supported in this browser (try Chrome/Edge).");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);
    setError(null);
    setVoiceNote(null);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      setIsListening(false);
      if (transcript) handleVoiceCommand(transcript);
    };
    recognition.onerror = () => {
      setIsListening(false);
      setError("Could not capture voice input. Check microphone permission.");
    };
    recognition.onend = () => setIsListening(false);

    recognition.start();
  };

  return (
    <div className="flex flex-col gap-2.5 text-[#111111]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Wand2 className="h-3.5 w-3.5 text-[#2563eb]" />
          <span className="text-xs font-semibold">LiveMorph Director</span>
        </div>
        <span className="text-[10px] font-mono-tech text-[#52525b]">Text & Voice</span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="relative">
          <textarea
            id="director-idea-input"
            name="directorIdea"
            rows={2}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder='Try: "Make my room look like a movie trailer"'
            className="w-full resize-none rounded border border-[#e4e4e7] bg-white px-2.5 py-2 pr-9 text-xs text-[#111111] placeholder:text-[#a1a1aa] focus:border-[#2563eb] outline-none"
          />
          <button
            type="button"
            onClick={toggleVoice}
            title="Voice Direction"
            className={`absolute right-1.5 top-1.5 rounded p-1 transition-colors ${
              isListening
                ? "bg-red-50 text-red-600"
                : "text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#111111]"
            }`}
          >
            {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
        </div>

        <button
          type="submit"
          disabled={isLoading || idea.trim().length < 2}
          className="inline-flex items-center justify-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#f4f4f5] disabled:opacity-40 transition-colors"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Composing...
            </>
          ) : (
            <>
              <Wand2 className="h-3.5 w-3.5 text-[#2563eb]" />
              Propose Scene Plan
            </>
          )}
        </button>
      </form>

      {voiceNote && (
        <p className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] text-blue-800">
          {voiceNote}
        </p>
      )}

      {error && (
        <p className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
          {error}
        </p>
      )}

      {proposal && (
        <div className="rounded border border-[#e4e4e7] bg-white p-2.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">{proposal.stack.name}</span>
            <button
              type="button"
              onClick={() => {
                stopPreviewCountdown(true);
                setProposal(null);
              }}
              className="text-[#52525b] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mb-2 text-[11px] leading-relaxed text-[#52525b]">
            {proposal.rationale}
          </p>

          <div className="mb-2.5 flex flex-col gap-1.5">
            {proposal.stack.layers.map((layer, idx) => (
              <div
                key={idx}
                className="rounded border border-[#e4e4e7] bg-[#fafafa] px-2 py-1 text-[11px]"
              >
                <div className="flex items-center justify-between font-medium">
                  <span>
                    {layer.kind.toUpperCase()} · {layer.label}
                  </span>
                  <span className="font-mono-tech text-[#52525b]">
                    {Math.round(layer.intensity * 100)}%
                  </span>
                </div>
                <p className="mt-0.5 text-[#52525b] line-clamp-2">{layer.prompt}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {previewSecondsLeft !== null ? (
              <button
                type="button"
                onClick={() => stopPreviewCountdown(true)}
                className="inline-flex items-center justify-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Revert ({previewSecondsLeft}s)
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePreview5s}
                className="inline-flex items-center justify-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#fafafa]"
              >
                <Eye className="h-3.5 w-3.5 text-[#2563eb]" />
                5s Preview
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopPreviewCountdown(false);
                previousStackRef.current = null;
                onApproveStack(proposal.stack);
                setProposal(null);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded bg-[#2563eb] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {previewSecondsLeft !== null ? "Keep Look" : "Approve & Apply"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
