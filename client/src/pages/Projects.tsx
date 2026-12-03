import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, Play, Trash2, Sparkles } from "lucide-react";
import { deleteProject, fetchProjects } from "../services/api";
import { useStudioStore, type SavedProjectItem } from "../store/studio";

export function Projects() {
  const navigate = useNavigate();
  const { projects, setProjects, setStack, setProviderId } = useStudioStore();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProjects()
      .then((res) => {
        if (active) setProjects(res.projects);
      })
      .catch(() => {
        // Keep local projects if offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setProjects]);

  const handleOpen = (project: SavedProjectItem) => {
    setStack(project.stack);
    setProviderId(project.providerUsed);
    navigate("/studio?mode=looks");
  };

  const handleDelete = async (id: string) => {
    setProjects(projects.filter((p) => p.id !== id));
    try {
      await deleteProject(id);
    } catch {
      // Local item removed
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <span className="text-xs font-mono-tech uppercase tracking-widest text-sky-400">
            Creator Workspace
          </span>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-white">
            Saved Projects & Scene Memory
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Reload saved Morph Stacks and studio configurations in one click.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/studio")}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          New Studio Session
        </button>
      </div>

      {loading && (
        <p className="mt-6 text-xs text-zinc-500">Syncing workspace projects...</p>
      )}

      {projects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] p-12 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-zinc-600" />
          <h2 className="mt-3 font-display text-base font-semibold text-zinc-200">
            No saved projects yet
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Open the Studio, build a Morph Stack, and click Save Project to store it here.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B0C10] p-5"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono-tech text-zinc-500">
                  <span>{proj.providerUsed === "decart" ? "DECART LIVE" : "PREVIEW WEBGL"}</span>
                  <span>{new Date(proj.createdAt).toLocaleDateString()}</span>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-white">
                  {proj.title}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Stack: <span className="text-zinc-200">{proj.stack.name}</span>
                </p>
                {proj.notes && (
                  <p className="mt-2 text-xs text-zinc-500 line-clamp-2">{proj.notes}</p>
                )}
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpen(proj)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(proj.id)}
                  title="Delete project"
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
