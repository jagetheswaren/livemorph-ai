import {
  FaceLandmarker,
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { ResolvedLook } from "@livemorph/shared";
import type { ConnectOptions, MorphProvider, MorphSession } from "./types";

interface PreparedCutout {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task";

/**
 * Strips pure/near-white garment backgrounds to alpha transparency and trims
 * bounding whitespace so garments fit cleanly onto tracked body landmarks.
 */
async function prepareGarmentCutout(dataUrl: string): Promise<PreparedCutout | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      const raw = document.createElement("canvas");
      raw.width = w;
      raw.height = h;
      const ctx = raw.getContext("2d", { willReadFrequently: true });
      if (!ctx) return resolve(null);

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      let minX = w,
        minY = h,
        maxX = 0,
        maxY = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const r = d[i],
            g = d[i + 1],
            b = d[i + 2],
            a = d[i + 3];

          // Key out white / light-neutral studio backdrops
          const maxCh = Math.max(r, g, b);
          const minCh = Math.min(r, g, b);
          if (a < 20 || (minCh > 230 && maxCh - minCh < 22)) {
            d[i + 3] = 0;
          } else {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        return resolve({ canvas: raw, width: w, height: h });
      }

      ctx.putImageData(imgData, 0, 0);
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const cropped = document.createElement("canvas");
      cropped.width = cw;
      cropped.height = ch;
      const cCtx = cropped.getContext("2d");
      if (!cCtx) return resolve({ canvas: raw, width: w, height: h });
      cCtx.drawImage(raw, minX, minY, cw, ch, 0, 0, cw, ch);
      resolve({ canvas: cropped, width: cw, height: ch });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function createLandmarkers() {
  const vision = await FilesetResolver.forVisionTasks("/mediapipe-wasm");

  let pose: PoseLandmarker | null = null;
  let face: FaceLandmarker | null = null;

  try {
    pose = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: "GPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  } catch {
    pose = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  }

  try {
    face = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "GPU" },
      runningMode: "VIDEO",
      numFaces: 1,
    });
  } catch {
    face = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      numFaces: 1,
    });
  }

  return { pose, face };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export const mediapipeFitProvider: MorphProvider = {
  id: "mediapipe-fit",
  label: "AR Body/Face Fit (Local MediaPipe, Free)",
  isGenerativeAI: false,
  costPerSecondUsd: 0,

  async connect(input: MediaStream, opts: ConnectOptions): Promise<MorphSession> {
    opts.onStatusChange?.(
      "connecting",
      "Loading MediaPipe Pose & Face tracking models..."
    );

    const video = document.createElement("video");
    video.srcObject = input;
    video.muted = true;
    video.playsInline = true;

    await new Promise<void>((resolve, reject) => {
      const done = () => video.play().then(() => resolve()).catch(reject);
      if (video.readyState >= 2) done();
      else {
        video.onloadedmetadata = done;
        video.onerror = () => reject(new Error("Failed to read input video stream."));
      }
    });

    const { pose, face } = await createLandmarkers();

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D Canvas unavailable for AR Try-On.");

    let currentLook: ResolvedLook = opts.initialLook;
    let cutout: PreparedCutout | null = currentLook.referenceImageDataUrl
      ? await prepareGarmentCutout(currentLook.referenceImageDataUrl)
      : null;

    let running = true;
    let rafId = 0;
    let lastVideoTime = -1;

    // Smoothed overlay box
    let smoothState: {
      cx: number;
      cy: number;
      w: number;
      h: number;
      angle: number;
    } | null = null;

    const render = () => {
      if (!running) return;

      if (video.readyState >= 2) {
        if (
          video.videoWidth > 0 &&
          (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
        ) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const nowMs = performance.now();
        const cat = currentLook.garmentCategory ?? "top";
        const needsFace = cat === "eyewear" || cat === "headwear";

        let targetBox: { cx: number; cy: number; w: number; h: number; angle: number } | null =
          null;

        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;

          if (needsFace && face) {
            const res = face.detectForVideo(video, nowMs);
            const lm: NormalizedLandmark[] | undefined = res.faceLandmarks?.[0];
            if (lm && lm.length > 454) {
              if (cat === "eyewear") {
                const le = lm[33];
                const re = lm[263];
                const bridge = lm[168];
                const dx = (re.x - le.x) * canvas.width;
                const dy = (re.y - le.y) * canvas.height;
                const eyeSpan = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);
                const targetW = eyeSpan * 1.58;
                const aspect = cutout ? cutout.height / Math.max(1, cutout.width) : 0.4;
                targetBox = {
                  cx: bridge.x * canvas.width,
                  cy: bridge.y * canvas.height + eyeSpan * 0.05,
                  w: targetW,
                  h: targetW * aspect,
                  angle,
                };
              } else {
                const lt = lm[234];
                const rt = lm[454];
                const top = lm[10];
                const dx = (rt.x - lt.x) * canvas.width;
                const dy = (rt.y - lt.y) * canvas.height;
                const headW = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);
                const targetW = headW * 1.35;
                const aspect = cutout ? cutout.height / Math.max(1, cutout.width) : 0.7;
                targetBox = {
                  cx: top.x * canvas.width,
                  cy: top.y * canvas.height - targetW * aspect * 0.35,
                  w: targetW,
                  h: targetW * aspect,
                  angle,
                };
              }
            }
          } else if (!needsFace && pose) {
            const res = pose.detectForVideo(video, nowMs);
            const lm: NormalizedLandmark[] | undefined = res.landmarks?.[0];
            if (lm && lm.length > 24) {
              const ls = lm[11];
              const rs = lm[12];
              const lh = lm[23];
              const rh = lm[24];

              if ((ls.visibility ?? 1) > 0.35 && (rs.visibility ?? 1) > 0.35) {
                const lsx = ls.x * canvas.width;
                const lsy = ls.y * canvas.height;
                const rsx = rs.x * canvas.width;
                const rsy = rs.y * canvas.height;

                const midSx = (lsx + rsx) / 2;
                const midSy = (lsy + rsy) / 2;
                const midHx = ((lh.x + rh.x) / 2) * canvas.width;
                const midHy = ((lh.y + rh.y) / 2) * canvas.height;

                // Note: landmark 11 (left shoulder) is right side of unmirrored frame, 12 is left
                const dx = lsx - rsx;
                const dy = lsy - rsy;
                const shoulderW = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);
                const torsoH = Math.max(shoulderW * 1.1, Math.hypot(midHx - midSx, midHy - midSy));

                const widthMul = cat === "jacket" ? 1.56 : cat === "dress" ? 1.48 : 1.44;
                const heightMul = cat === "dress" ? 1.65 : 1.18;

                const drawW = shoulderW * widthMul;
                const drawH = torsoH * heightMul;

                targetBox = {
                  cx: midSx + (midHx - midSx) * (cat === "dress" ? 0.56 : 0.42),
                  cy: midSy + (midHy - midSy) * (cat === "dress" ? 0.56 : 0.42),
                  w: drawW,
                  h: drawH,
                  angle,
                };
              }
            }
          }
        }

        if (targetBox) {
          if (!smoothState) {
            smoothState = targetBox;
          } else {
            smoothState = {
              cx: lerp(smoothState.cx, targetBox.cx, 0.35),
              cy: lerp(smoothState.cy, targetBox.cy, 0.35),
              w: lerp(smoothState.w, targetBox.w, 0.35),
              h: lerp(smoothState.h, targetBox.h, 0.35),
              angle: lerp(smoothState.angle, targetBox.angle, 0.35),
            };
          }
        }

        if (cutout && smoothState) {
          ctx.save();
          ctx.translate(smoothState.cx, smoothState.cy);
          ctx.rotate(smoothState.angle);
          ctx.globalAlpha = 0.94;
          ctx.drawImage(
            cutout.canvas,
            -smoothState.w / 2,
            -smoothState.h / 2,
            smoothState.w,
            smoothState.h
          );
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    render();

    const output = canvas.captureStream(30);
    opts.onStatusChange?.("live", "MediaPipe AR Body/Face Fit running (0 credits)");

    return {
      providerId: "mediapipe-fit",
      modelId: "mediapipe-pose-face",
      output,
      async setLook(look: ResolvedLook) {
        currentLook = look;
        cutout = look.referenceImageDataUrl
          ? await prepareGarmentCutout(look.referenceImageDataUrl)
          : null;
      },
      stop() {
        running = false;
        cancelAnimationFrame(rafId);
        output.getTracks().forEach((t) => t.stop());
        video.srcObject = null;
        pose?.close();
        face?.close();
        opts.onStatusChange?.("disconnected", "AR Try-On session stopped");
      },
    };
  },
};
