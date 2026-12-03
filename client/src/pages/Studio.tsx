import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  BUILTIN_PRESETS,
  DECART_MODEL_CATALOG,
  EXAMPLE_PROMPTS,
  buildTryOnPrompt,
  type GarmentItem,
  type MorphStack,
} from "@livemorph/shared";
import {
  BookmarkPlus,
  Cpu,
  AlertTriangle,
  FlipHorizontal,
  Download,
  History,
  Play,
  X,
  PanelRightClose,
  PanelRightOpen,
  Shirt,
  Sparkles,
  Film,
  Loader2,
} from "lucide-react";
import { LiveCompare } from "../components/LiveCompare";
import { GarmentFilmStrip } from "../components/GarmentFilmStrip";
import { MorphStackPanel } from "../components/MorphStackPanel";
import { DirectorPanel } from "../components/DirectorPanel";
import { ReferenceLab } from "../components/ReferenceLab";
import { CostMeter } from "../components/CostMeter";
import { RecordBar } from "../components/RecordBar";
import { useCamera } from "../hooks/useCamera";
import { useRecorder, type RecordedClip } from "../hooks/useRecorder";
import { useMorphSession } from "../hooks/useMorphSession";
import {
  fetchGarments,
  getVideoJobResultUrl,
  getVideoJobStatus,
  saveGarment,
  saveProject,
  saveRemix,
  submitVideoJob,
} from "../services/api";
import { useStudioStore } from "../store/studio";

export function Studio() {
  const [searchParams] = useSearchParams();
  const outputVideoRef = useRef<HTMLVideoElement | null>(null);
  const jobFileRef = useRef<HTMLInputElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [previewClip, setPreviewClip] = useState<RecordedClip | null>(null);
  const [toolsOpen, setToolsOpen] = useState(true);

  const [jobPrompt, setJobPrompt] = useState("Transform the scene into a cinematic anime movie");
  const [jobFile, setJobFile] = useState<File | null>(null);
  const [jobState, setJobState] = useState<{
    id: string;
    status: string;
    error?: string;
  } | null>(null);

  const isEmbed = searchParams.get("embed") === "1";

  const {
    studioMode,
    setStudioMode,
    providerId,
    setProviderId,
    modelId,
    setModelId,
    stack,
    setStack,
    selectGarment,
    selectSecondaryGarment,
    addCustomGarment,
    setGarments,
    mirror,
    setMirror,
    sessionStatus,
    serverStatus,
    user,
    historyStacks,
    addLocalProject,
    addLocalRemix,
  } = useStudioStore();

  const camera = useCamera();
  const recorder = useRecorder();
  const morph = useMorphSession();

  useEffect(() => {
    const presetId = searchParams.get("preset");
    if (presetId) {
      const found = BUILTIN_PRESETS.find((p) => p.id === presetId);
      if (found) {
        setStudioMode("looks");
        setStack(found.stack);
      }
    }
    const modeParam = searchParams.get("mode");
    if (modeParam === "wardrobe" || modeParam === "looks" || modeParam === "upload") {
      setStudioMode(modeParam);
    }
  }, [searchParams, setStack, setStudioMode]);

  useEffect(() => {
    fetchGarments()
      .then((res) => {
        if (res.garments.length > 0) setGarments(res.garments);
      })
      .catch(() => {});
  }, [setGarments]);

  useEffect(() => {
    if (morph.isLive && providerId === "local-shader") {
      void morph.applyCurrentLook();
    }
  }, [stack, providerId, morph]);

  useEffect(() => {
    recorder.attachRollingBuffer(morph.outputStream);
    return () => recorder.stopRollingBuffer();
  }, [morph.outputStream]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!camera.stream && morph.isLive) {
      morph.stopSession();
    }
  }, [camera.stream]); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleStartSession = async () => {
    if (!camera.stream) {
      const s = await camera.startCamera();
      if (!s) return;
      await morph.startSession(s);
      return;
    }
    await morph.startSession(camera.stream);
  };

  const handleApplyGarment = (item: GarmentItem) => {
    setStudioMode("wardrobe");
    selectGarment(item);
    if (morph.isLive) {
      queueMicrotask(() => {
        void morph.applyCurrentLook();
      });
    }
    showToast(`Selected ${item.name}`);
  };

  const handleApplySecondaryGarment = (item: GarmentItem | null) => {
    selectSecondaryGarment(item);
    if (morph.isLive) {
      queueMicrotask(() => {
        void morph.applyCurrentLook();
      });
    }
  };

  const handleQuickUploadGarment = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showToast("Please choose a PNG, JPG, or WEBP garment image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Garment image must be under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Custom Garment";
      const baseItem = {
        name: cleanName,
        category: "top" as const,
        color: "custom",
        material: "tailored fabric",
        fit: "natural",
        prompt: buildTryOnPrompt({
          name: cleanName,
          category: "top",
          color: "custom",
          material: "tailored fabric",
          fit: "natural",
        }),
        imageDataUrl: reader.result,
        isCustom: true,
      };
      try {
        const res = await saveGarment(baseItem);
        addCustomGarment(res.garment);
      } catch {
        addCustomGarment({ id: `garment-${Date.now()}`, ...baseItem });
      }
      showToast(`Added ${cleanName} to Wardrobe`);
    };
    reader.readAsDataURL(file);
  };

  const handleApproveDirectorStack = async (proposed: MorphStack) => {
    setStudioMode("looks");
    setStack(proposed);
    if (morph.isLive) {
      queueMicrotask(() => {
        void morph.applyCurrentLook();
      });
    }
    showToast(`Applied Director plan: ${proposed.name}`);
  };

  const handleSaveRemix = async () => {
    const fallbackItem = {
      id: `remix-${Date.now()}`,
      stack: structuredClone(stack),
      tags: stack.layers.map((l) => l.kind),
      createdAt: new Date().toISOString(),
    };
    try {
      const res = await saveRemix({ stack, tags: fallbackItem.tags });
      addLocalRemix(res.remix);
      showToast("Saved to Scene Remixes.");
    } catch {
      addLocalRemix(fallbackItem);
      showToast("Saved Remix locally.");
    }
  };

  const handleSaveProject = async () => {
    const title = stack.name || "Untitled Studio Scene";
    const fallbackItem = {
      id: `proj-${Date.now()}`,
      title,
      stack: structuredClone(stack),
      providerUsed: providerId,
      durationSeconds: recorder.lastClip?.durationSeconds ?? 0,
      createdAt: new Date().toISOString(),
    };
    try {
      const res = await saveProject({
        title,
        stack,
        providerUsed: providerId,
        durationSeconds: fallbackItem.durationSeconds,
      });
      addLocalProject(res.project);
      showToast("Project saved to Workspace.");
    } catch {
      addLocalProject(fallbackItem);
      showToast("Project saved locally.");
    }
  };

  const handleSubmitBatchJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobFile) return;
    if (jobFile.size > 35 * 1024 * 1024) {
      setJobState({ id: "", status: "failed", error: "Video must be under 35 MB." });
      return;
    }

    setJobState({ id: "", status: "submitting" });
    try {
      const reader = new FileReader();
      const base64Url = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Failed to read video file"));
        reader.readAsDataURL(jobFile);
      });

      const submitted = await submitVideoJob({
        prompt: jobPrompt,
        modelId: "lucy-latest",
        videoDataUrl: base64Url,
        mimeType: jobFile.type || "video/mp4",
      });

      setJobState({ id: submitted.job_id, status: submitted.status });

      const pollTimer = window.setInterval(async () => {
        try {
          const st = await getVideoJobStatus(submitted.job_id);
          setJobState({ id: st.job_id, status: st.status });
          if (st.status === "completed" || st.status === "failed") {
            window.clearInterval(pollTimer);
          }
        } catch (err) {
          window.clearInterval(pollTimer);
          setJobState({
            id: submitted.job_id,
            status: "failed",
            error: err instanceof Error ? err.message : "Polling failed",
          });
        }
      }, 2500);
    } catch (err) {
      setJobState({
        id: "",
        status: "failed",
        error: err instanceof Error ? err.message : "Job submission failed.",
      });
    }
  };

  const needsDecartSetup =
    providerId === "decart" && serverStatus !== null && !serverStatus.decartConfigured;

  return (
    <div
      className={`mx-auto flex ${
        isEmbed ? "h-screen" : "h-[calc(100vh-3.5rem)]"
      } max-w-[1600px] flex-col gap-2.5 p-3 bg-white text-[#111111] overflow-y-auto lg:overflow-hidden`}
    >
      {/* Top Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-[#fafafa] p-1">
          <button
            type="button"
            onClick={() => setStudioMode("wardrobe")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
              studioMode === "wardrobe" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
            }`}
          >
            <Shirt className="h-3.5 w-3.5" />
            Wardrobe
          </button>
          <button
            type="button"
            onClick={() => setStudioMode("looks")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
              studioMode === "looks" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Looks
          </button>
          {!isEmbed && (
            <button
              type="button"
              onClick={() => setStudioMode("upload")}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
                studioMode === "upload" ? "bg-[#111111] text-white" : "text-[#52525b] hover:text-[#111111]"
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Video Job
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs text-emerald-800">
              {toast}
            </div>
          )}

          {!isEmbed && (
            <button
              type="button"
              onClick={() => setToolsOpen(!toolsOpen)}
              className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-3 py-1 text-xs text-[#111111] hover:bg-[#fafafa]"
            >
              {toolsOpen ? (
                <>
                  <PanelRightClose className="h-3.5 w-3.5" />
                  Hide Tools
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-3.5 w-3.5 text-[#2563eb]" />
                  Show Tools
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Contextual Alerts */}
      {(needsDecartSetup || (providerId === "decart" && !needsDecartSetup && !user) || morph.sessionError) && (
        <div className="flex flex-wrap items-center gap-2">
          {needsDecartSetup && (
            <div className="flex flex-1 items-center justify-between gap-3 rounded border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>DECART_API_KEY</strong> is not set in <code>server/.env</code>. Switch provider below to{" "}
                  <strong>Preview only, no clothing</strong> or configure your key in Settings.
                </span>
              </div>
              <Link to="/settings" className="shrink-0 underline font-medium">
                Settings
              </Link>
            </div>
          )}

          {providerId === "decart" && !needsDecartSetup && !user && (
            <div className="flex flex-1 items-center justify-between gap-3 rounded border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-800">
              <span>Sign in so Cost Guard can enforce per-user Live AI budgets.</span>
              <Link to="/auth" className="shrink-0 font-semibold underline">
                Sign In
              </Link>
            </div>
          )}

          {morph.sessionError && (
            <div className="flex flex-1 items-center justify-between gap-2 rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
              <span>{morph.sessionError}</span>
              <button
                type="button"
                onClick={() => morph.setSessionError(null)}
                className="text-[11px] underline"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Stage + Collapsible Right Tools Column */}
      <div
        className={`grid flex-1 min-h-0 gap-2.5 ${
          toolsOpen && !isEmbed
            ? "grid-cols-1 lg:grid-cols-[1fr_330px]"
            : "grid-cols-1"
        }`}
      >
        <section className="flex flex-col gap-2 min-h-0">
          {studioMode === "upload" ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded border border-[#e4e4e7] bg-[#fafafa] p-6">
              <div className="w-full max-w-lg">
                <span className="text-xs font-mono-tech uppercase text-[#2563eb]">
                  Async Cloud Render · Decart Queue
                </span>
                <h2 className="mt-1 text-lg font-semibold">Transform an Uploaded Video</h2>
                <p className="mt-1 text-xs text-[#52525b]">
                  Submit an MP4/WebM clip to Decart’s async video queue, or switch to Wardrobe / Looks and use{" "}
                  <strong>Upload Video</strong> on the stage.
                </p>

                <form onSubmit={handleSubmitBatchJob} className="mt-4 flex flex-col gap-3">
                  <input
                    id="batch-job-file"
                    name="batchJobFile"
                    ref={jobFileRef}
                    type="file"
                    accept="video/mp4,video/webm,video/*"
                    onChange={(e) => setJobFile(e.target.files?.[0] ?? null)}
                    className="rounded border border-[#e4e4e7] bg-white p-2.5 text-xs"
                  />
                  <textarea
                    id="batch-job-prompt"
                    name="batchJobPrompt"
                    rows={3}
                    value={jobPrompt}
                    onChange={(e) => setJobPrompt(e.target.value)}
                    placeholder="Describe how to transform this video..."
                    className="rounded border border-[#e4e4e7] bg-white p-2.5 text-xs outline-none focus:border-[#2563eb]"
                  />
                  <button
                    type="submit"
                    disabled={!jobFile || jobState?.status === "submitting" || jobState?.status === "processing"}
                    className="inline-flex items-center justify-center gap-2 rounded bg-[#2563eb] px-4 py-2 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-40"
                  >
                    {jobState?.status === "submitting" || jobState?.status === "processing" ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Job {jobState.status}...
                      </>
                    ) : (
                      "Submit Batch Video Job"
                    )}
                  </button>
                </form>

                {jobState && (
                  <div className="mt-4 rounded border border-[#e4e4e7] bg-white p-3 text-xs">
                    <div>
                      Status: <strong className="uppercase text-[#2563eb]">{jobState.status}</strong>
                    </div>
                    {jobState.error && <p className="mt-1 text-red-600">{jobState.error}</p>}
                    {jobState.status === "completed" && jobState.id && (
                      <a
                        href={getVideoJobResultUrl(jobState.id)}
                        download={`livemorph-job-${jobState.id}.mp4`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Transformed Video
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-[210px]">
                <LiveCompare
                  inputStream={camera.stream}
                  outputStream={morph.outputStream}
                  isCameraLoading={camera.isLoading}
                  cameraError={camera.error}
                  mirror={mirror}
                  outputVideoRef={outputVideoRef}
                  onStartCamera={() => void camera.startCamera()}
                  onStartScreen={() => void camera.startScreenCapture()}
                  onUploadVideo={(file) => void camera.startUploadedVideo(file)}
                  onDropGarment={handleApplyGarment}
                />
              </div>

              {studioMode === "wardrobe" && (
                <GarmentFilmStrip
                  onSelectGarment={handleApplyGarment}
                  onSelectSecondary={handleApplySecondaryGarment}
                  onQuickUpload={handleQuickUploadGarment}
                />
              )}

              <RecordBar
                hasInput={Boolean(camera.stream)}
                hasOutput={Boolean(morph.outputStream)}
                sessionStatus={sessionStatus}
                providerId={providerId}
                isRecording={recorder.isRecording}
                elapsedSeconds={recorder.elapsedSeconds}
                isRollingReady={recorder.isRollingReady}
                lastClip={recorder.lastClip}
                mirror={mirror}
                onStartCamera={() => void camera.startCamera()}
                onStopInput={camera.stopInput}
                onToggleMirror={() => setMirror(!mirror)}
                onStartSession={() => void handleStartSession()}
                onStopSession={morph.stopSession}
                onToggleRecording={() =>
                  recorder.isRecording
                    ? recorder.stopRecording()
                    : recorder.startRecording(morph.outputStream)
                }
                onCaptureMoment10s={() => {
                  void recorder.captureMoment10s().then((clip) => {
                    if (clip) showToast(`Captured last ${clip.durationSeconds}s moment!`);
                  });
                }}
                onCaptureStill={() => recorder.captureScreenshot(outputVideoRef.current)}
                onDownloadLast={() => {
                  if (recorder.lastClip) recorder.downloadClip(recorder.lastClip);
                }}
                onProviderChange={(id) => setProviderId(id)}
                onStartScreen={() => void camera.startScreenCapture()}
                onUploadVideo={(f) => void camera.startUploadedVideo(f)}
              />
            </>
          )}
        </section>

        {toolsOpen && !isEmbed && (
          <aside className="flex flex-col gap-3 rounded border border-[#e4e4e7] bg-[#fafafa] p-3 overflow-y-auto">
            <CostMeter />

            <DirectorPanel
              onApproveStack={handleApproveDirectorStack}
              onVoiceAction={(action) => {
                if (action === "start-recording" && morph.outputStream) {
                  recorder.startRecording(morph.outputStream);
                } else if (action === "stop-recording") {
                  recorder.stopRecording();
                } else if (action === "capture-moment") {
                  void recorder.captureMoment10s().then((clip) => {
                    if (clip) showToast(`Captured last ${clip.durationSeconds}s moment!`);
                  });
                }
              }}
            />

            <div className="border-t border-[#e4e4e7] pt-3">
              <MorphStackPanel
                isLive={morph.isLive}
                onApplyLook={() => void morph.applyCurrentLook()}
                onSaveRemix={() => void handleSaveRemix()}
              />
            </div>

            <ReferenceLab
              onReferenceChanged={() => {
                if (morph.isLive) void morph.applyCurrentLook();
              }}
            />

            <div className="border-t border-[#e4e4e7] pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-[#2563eb]" />
                  <span className="text-xs font-semibold">AI Model Router</span>
                </div>
                {camera.sourceType === "camera" && camera.isActive && (
                  <button
                    type="button"
                    onClick={() => void camera.toggleFacingMode()}
                    className="inline-flex items-center gap-1 text-[11px] text-[#52525b] hover:text-[#111111]"
                  >
                    <FlipHorizontal className="h-3 w-3" />
                    Flip Camera
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1">
                {DECART_MODEL_CATALOG.map((m) => {
                  const selected = modelId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModelId(m.id)}
                      className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-left transition-colors ${
                        selected
                          ? "border-[#2563eb] bg-blue-50 text-[#111111]"
                          : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#111111]"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-xs font-medium text-[#111111]">{m.label}</div>
                        <div className="truncate text-[10px] text-[#52525b]">{m.description}</div>
                      </div>
                      <span className="shrink-0 font-mono-tech text-[10px] text-[#52525b]">
                        {m.creditsPerSecond}cr/s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#e4e4e7] pt-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525b]">
                  <History className="h-3 w-3" />
                  Scene Memory
                </span>
                <button
                  type="button"
                  onClick={handleSaveProject}
                  className="inline-flex items-center gap-1 text-[11px] text-[#2563eb] hover:underline"
                >
                  <BookmarkPlus className="h-3 w-3" />
                  Save Project
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {historyStacks.slice(0, 4).map((h, i) => (
                  <button
                    key={`${h.name}-${i}`}
                    type="button"
                    onClick={() => {
                      setStudioMode("looks");
                      setStack(h);
                    }}
                    className="max-w-full truncate rounded border border-[#e4e4e7] bg-white px-2 py-0.5 text-[10px] text-[#111111] hover:border-[#2563eb]"
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#e4e4e7] pt-3">
              <span className="text-[10px] uppercase tracking-wider text-[#52525b]">
                Quick Face & Scene Prompts
              </span>
              <div className="mt-1.5 flex flex-col gap-1">
                {EXAMPLE_PROMPTS.slice(0, 3).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setStudioMode("looks");
                      const updated = structuredClone(stack);
                      if (updated.layers[0]) updated.layers[0].prompt = ex;
                      setStack(updated);
                    }}
                    className="rounded border border-[#e4e4e7] bg-white px-2 py-1 text-left text-[11px] text-[#52525b] hover:text-[#111111]"
                  >
                    “{ex}”
                  </button>
                ))}
              </div>
            </div>

            {recorder.clips.length > 0 && (
              <div className="border-t border-[#e4e4e7] pt-3">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#52525b]">
                  Recorded Takes
                </span>
                <div className="mt-1.5 flex flex-col gap-1">
                  {recorder.clips.slice(0, 4).map((clip) => (
                    <div
                      key={clip.id}
                      className="flex items-center justify-between rounded border border-[#e4e4e7] bg-white px-2 py-1 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewClip(clip)}
                        className="inline-flex items-center gap-1.5 truncate hover:text-[#2563eb]"
                      >
                        <Play className="h-3 w-3 text-[#2563eb] shrink-0" />
                        <span className="truncate">
                          {clip.label} · {clip.durationSeconds}s
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => recorder.downloadClip(clip)}
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline shrink-0 ml-2"
                      >
                        <Download className="h-3 w-3" />
                        Save
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Recorded Clip Playback Modal */}
      {previewClip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded border border-[#e4e4e7] bg-white p-4 text-[#111111]">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">{previewClip.label}</h3>
                <p className="text-[11px] font-mono-tech text-[#52525b]">
                  {previewClip.durationSeconds}s · {previewClip.mimeType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                className="rounded p-1 text-[#52525b] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <video
              src={previewClip.url}
              controls
              autoPlay
              loop
              className="max-h-[60vh] w-full rounded border border-[#e4e4e7] bg-black"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                className="rounded border border-[#e4e4e7] px-3.5 py-1.5 text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => recorder.downloadClip(previewClip)}
                className="inline-flex items-center gap-1.5 rounded bg-[#2563eb] px-3.5 py-1.5 text-xs font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download Clip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
