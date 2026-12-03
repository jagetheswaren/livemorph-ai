import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useStudioStore } from "../store/studio";

interface ReferenceLabProps {
  onReferenceChanged?: () => void;
}

export function ReferenceLab({ onReferenceChanged }: ReferenceLabProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { referenceImageDataUrl, setReferenceImage, providerId } = useStudioStore();

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please drop a valid image file (PNG, JPG, WEBP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Reference image must be under 5 MB.");
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setReferenceImage(reader.result);
        onReferenceChanged?.();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-2 border-t border-[#e4e4e7] pt-3 text-[#111111]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">Reference Image</span>
        {referenceImageDataUrl && (
          <button
            type="button"
            onClick={() => {
              setReferenceImage(null);
              onReferenceChanged?.();
            }}
            className="inline-flex items-center gap-1 text-[11px] text-[#52525b] hover:text-red-600"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <input
        id="reference-lab-upload"
        name="referenceImage"
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />

      {referenceImageDataUrl ? (
        <div className="overflow-hidden rounded border border-[#e4e4e7] bg-white">
          <img
            src={referenceImageDataUrl}
            alt="Reference style guide"
            className="h-24 w-full object-contain bg-white p-1"
          />
          <div className="flex items-center justify-between border-t border-[#e4e4e7] bg-[#fafafa] px-2.5 py-1 text-[10px] text-[#52525b]">
            <span>
              {providerId === "decart"
                ? "Active visual reference"
                : "Palette tint active (Preview only)"}
            </span>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-[#2563eb] hover:underline"
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded border border-dashed border-[#d4d4d8] bg-white px-3 py-3 text-center hover:border-[#2563eb]"
        >
          <ImagePlus className="mb-1 h-4 w-4 text-[#52525b]" />
          <span className="text-[11px] font-medium text-[#111111]">Drop reference image</span>
          <span className="text-[10px] text-[#52525b]">Guides try-on or restyle</span>
        </div>
      )}

      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
