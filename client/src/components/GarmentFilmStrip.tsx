import { useRef } from "react";
import { Plus, Shirt, Layers, X } from "lucide-react";
import type { GarmentItem } from "@livemorph/shared";
import { useStudioStore } from "../store/studio";

interface GarmentFilmStripProps {
  onSelectGarment: (item: GarmentItem) => void;
  onSelectSecondary: (item: GarmentItem | null) => void;
  onQuickUpload: (file: File) => void;
}

export function GarmentFilmStrip({
  onSelectGarment,
  onSelectSecondary,
  onQuickUpload,
}: GarmentFilmStripProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { garments, activeGarment, secondaryGarment } = useStudioStore();

  return (
    <div className="flex flex-col gap-2 rounded border border-[#e4e4e7] bg-[#fafafa] p-2.5 text-[#111111]">
      <input
        id="filmstrip-garment-upload"
        name="filmstripGarmentUpload"
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onQuickUpload(f);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 text-xs">
          <Shirt className="h-3.5 w-3.5 text-[#2563eb]" />
          <span className="font-semibold">Garment Row</span>
          <span className="hidden sm:inline text-[11px] text-[#52525b]">
            Click or drag onto stage to try on
          </span>
        </div>

        <div className="flex items-center gap-2">
          {activeGarment && secondaryGarment && (
            <div className="inline-flex items-center gap-1.5 rounded border border-[#e4e4e7] bg-white px-2 py-0.5 text-[11px]">
              <Layers className="h-3 w-3 text-[#2563eb]" />
              <span>
                Outfit: {activeGarment.name} + {secondaryGarment.name}
              </span>
              <button
                type="button"
                onClick={() => onSelectSecondary(null)}
                aria-label="Clear layered garment"
                className="hover:text-red-600"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2.5 py-1 text-[11px] font-medium hover:bg-[#f4f4f5]"
          >
            <Plus className="h-3 w-3 text-[#2563eb]" />
            Add Piece
          </button>
        </div>
      </div>

      <div className="flex items-stretch gap-2 overflow-x-auto pb-0.5">
        {garments.map((item) => {
          const isPrimary = activeGarment?.id === item.id;
          const isSecond = secondaryGarment?.id === item.id;

          return (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/livemorph-garment", item.id);
                e.dataTransfer.effectAllowed = "copy";
              }}
              className={`group flex w-36 shrink-0 flex-col overflow-hidden rounded border bg-white ${
                isPrimary
                  ? "border-[#2563eb]"
                  : isSecond
                  ? "border-amber-500"
                  : "border-[#e4e4e7]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectGarment(item)}
                className="flex flex-col text-left focus:outline-none"
                aria-label={`Try on ${item.name}`}
              >
                <div className="relative h-16 w-full overflow-hidden bg-white border-b border-[#e4e4e7]">
                  <img
                    src={item.imageDataUrl}
                    alt={item.name}
                    draggable={false}
                    className="h-full w-full object-contain p-1"
                  />
                  <span className="absolute left-1 top-1 rounded border border-[#e4e4e7] bg-white px-1 py-0.5 text-[9px] font-mono-tech uppercase text-[#52525b]">
                    {item.category}
                  </span>
                </div>
                <div className="px-2 py-1">
                  <div className="truncate text-[11px] font-medium text-[#111111]">
                    {item.name}
                  </div>
                  <div className="truncate text-[10px] text-[#52525b]">
                    {item.color}
                  </div>
                </div>
              </button>

              {activeGarment && activeGarment.id !== item.id && (
                <button
                  type="button"
                  onClick={() => onSelectSecondary(isSecond ? null : item)}
                  className={`border-t border-[#e4e4e7] px-2 py-0.5 text-[10px] font-medium ${
                    isSecond
                      ? "bg-amber-50 text-amber-800"
                      : "text-[#52525b] hover:text-[#111111]"
                  }`}
                >
                  {isSecond ? "✓ Layered" : "+ Pair Outfit"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
