export interface GarmentCheckResult {
  ok: boolean;
  width: number;
  height: number;
  warnings: string[];
  error?: string;
}

/**
 * Validates garment images before upload:
 * - File type (PNG/JPG/WEBP) and size (<= 5 MB)
 * - Minimum 512x512 resolution check
 * - Perimeter brightness/variance heuristic to warn on busy/dark backgrounds
 */
export async function checkGarmentFile(
  file: File,
  dataUrl: string
): Promise<GarmentCheckResult> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return {
      ok: false,
      width: 0,
      height: 0,
      warnings: [],
      error: "Only PNG, JPG, and WEBP images are supported.",
    };
  }
  if (file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      width: 0,
      height: 0,
      warnings: [],
      error: "Garment image must be 5 MB or smaller.",
    };
  }

  return new Promise<GarmentCheckResult>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const warnings: string[] = [];

      if (width < 512 || height < 512) {
        warnings.push(
          `Resolution is ${width}×${height}. At least 512×512 is recommended for crisp virtual try-on.`
        );
      }

      const ratio = width / Math.max(1, height);
      if (ratio < 0.5 || ratio > 2.0) {
        warnings.push("Extreme aspect ratio detected; square or portrait clothing crops work best.");
      }

      // Sample perimeter pixels to warn if background is dark or busy
      const sample = document.createElement("canvas");
      sample.width = 48;
      sample.height = 48;
      const ctx = sample.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, 48, 48);
        const data = ctx.getImageData(0, 0, 48, 48).data;
        let lumSum = 0;
        let lumSqSum = 0;
        let count = 0;

        for (let y = 0; y < 48; y++) {
          for (let x = 0; x < 48; x++) {
            if (x < 4 || x >= 44 || y < 4 || y >= 44) {
              const i = (y * 48 + x) * 4;
              const a = data[i + 3] / 255;
              const lum =
                a < 0.2
                  ? 255
                  : 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
              lumSum += lum;
              lumSqSum += lum * lum;
              count++;
            }
          }
        }

        const mean = lumSum / Math.max(1, count);
        const std = Math.sqrt(Math.max(0, lumSqSum / Math.max(1, count) - mean * mean));

        if (mean < 190) {
          warnings.push("Background appears dark or colored; clean white backgrounds produce better try-on draping.");
        }
        if (std > 42) {
          warnings.push("Busy background or extra objects detected near edges; use a clothing-only cutout if possible.");
        }
      }

      resolve({ ok: true, width, height, warnings });
    };

    img.onerror = () => {
      resolve({
        ok: false,
        width: 0,
        height: 0,
        warnings: [],
        error: "Could not decode garment image.",
      });
    };

    img.src = dataUrl;
  });
}
