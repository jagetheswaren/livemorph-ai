import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { buildTryOnPrompt, type GarmentCategory, type GarmentItem } from "@livemorph/shared";
import { deleteGarment, fetchGarments, saveGarment } from "../services/api";
import { checkGarmentFile } from "../utils/garmentChecker";
import { useStudioStore } from "../store/studio";

export function Garments() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { garments, setGarments, addCustomGarment, removeGarment, selectGarment, setStudioMode } =
    useStudioStore();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<GarmentCategory>("dress");
  const [color, setColor] = useState("crimson");
  const [material, setMaterial] = useState("silk satin");
  const [fit, setFit] = useState("tailored");
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchGarments()
      .then((res) => {
        if (res.garments.length > 0) setGarments(res.garments);
      })
      .catch(() => {});
  }, [setGarments]);

  const handleFile = (file: File) => {
    setError(null);
    setWarnings([]);
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const check = await checkGarmentFile(file, reader.result);
      if (!check.ok) {
        setError(check.error ?? "Invalid garment image.");
        return;
      }
      setWarnings(check.warnings);
      setPreviewDataUrl(reader.result);
      if (!name.trim()) {
        setName(file.name.replace(/\.[^.]+$/, "").slice(0, 40));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      setError("Please select a garment image first.");
      return;
    }
    const cleanName = name.trim() || "Custom Garment";
    const payload = {
      name: cleanName,
      category,
      color: color.trim() || "neutral",
      material: material.trim() || "woven cotton",
      fit: fit.trim() || "relaxed",
      prompt: buildTryOnPrompt({
        name: cleanName,
        category,
        color: color.trim() || "neutral",
        material: material.trim() || "woven cotton",
        fit: fit.trim() || "relaxed",
      }),
      imageDataUrl: previewDataUrl,
      isCustom: true,
    };

    setSaving(true);
    try {
      const res = await saveGarment(payload);
      addCustomGarment(res.garment);
    } catch {
      addCustomGarment({ id: `garment-${Date.now()}`, ...payload });
    } finally {
      setSaving(false);
      setName("");
      setPreviewDataUrl(null);
      setWarnings([]);
    }
  };

  const handleTryOn = (item: GarmentItem) => {
    selectGarment(item);
    setStudioMode("wardrobe");
    navigate("/");
  };

  const handleDelete = async (item: GarmentItem) => {
    removeGarment(item.id);
    if (item.isCustom) {
      try {
        await deleteGarment(item.id);
      } catch {}
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 text-[#111111]">
      <div className="border-b border-[#e4e4e7] pb-4">
        <h1 className="text-xl font-semibold tracking-tight">Garment Library</h1>
        <p className="mt-1 text-xs text-[#52525b]">
          Upload clothing-only PNG/JPG/WEBP images on a clean white background (at least 512×512 px, max 5 MB).
        </p>
      </div>

      <form onSubmit={handleAdd} className="mt-6 rounded border border-[#e4e4e7] bg-[#fafafa] p-4">
        <h2 className="text-sm font-semibold">Add Garment</h2>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />

        <div className="mt-3 grid grid-cols-1 md:grid-cols-[160px_1fr] gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-40 flex-col items-center justify-center overflow-hidden rounded border border-dashed border-[#d4d4d8] bg-white text-xs text-[#52525b] hover:border-[#2563eb]"
          >
            {previewDataUrl ? (
              <img src={previewDataUrl} alt="Garment preview" className="h-full w-full object-contain p-2" />
            ) : (
              <>
                <Plus className="mb-1 h-4 w-4" />
                <span>Upload Image</span>
              </>
            )}
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="garment-name" className="block text-[11px] text-[#52525b] mb-1">
                Name
              </label>
              <input
                id="garment-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Emerald Midi Dress"
                className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#2563eb]"
              />
            </div>

            <div>
              <label htmlFor="garment-category" className="block text-[11px] text-[#52525b] mb-1">
                Category
              </label>
              <select
                id="garment-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
              >
                <option value="dress">Dress</option>
                <option value="top">Top / Shirt</option>
                <option value="jacket">Jacket / Coat</option>
                <option value="eyewear">Eyewear</option>
                <option value="headwear">Headwear</option>
              </select>
            </div>

            <div>
              <label htmlFor="garment-color" className="block text-[11px] text-[#52525b] mb-1">
                Color
              </label>
              <input
                id="garment-color"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
              />
            </div>

            <div>
              <label htmlFor="garment-material" className="block text-[11px] text-[#52525b] mb-1">
                Material & Fit
              </label>
              <div className="flex gap-2">
                <input
                  id="garment-material"
                  type="text"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-1/2 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
                <input
                  id="garment-fit"
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  className="w-1/2 rounded border border-[#e4e4e7] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            </div>

            {error && <p className="sm:col-span-2 text-xs text-red-600">{error}</p>}
            {warnings.length > 0 && (
              <div className="sm:col-span-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                {warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded bg-[#2563eb] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Garment"}
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {garments.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded border border-[#e4e4e7] bg-white p-3"
          >
            <div>
              <div className="h-36 w-full overflow-hidden rounded bg-white">
                <img src={item.imageDataUrl} alt={item.name} className="h-full w-full object-contain" />
              </div>
              <div className="mt-2 text-sm font-medium">{item.name}</div>
              <div className="text-xs text-[#52525b]">
                {item.category} · {item.color} · {item.material}
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleTryOn(item)}
                className="flex-1 rounded bg-[#2563eb] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1d4ed8]"
              >
                Try on
              </button>
              {item.isCustom && (
                <button
                  type="button"
                  onClick={() => void handleDelete(item)}
                  aria-label={`Delete ${item.name}`}
                  className="rounded border border-[#e4e4e7] p-1.5 text-[#52525b] hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
