import type { ResolvedLook, ShaderParams } from "@livemorph/shared";
import type { ConnectOptions, MorphProvider, MorphSession } from "./types";

const VERTEX_SHADER = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_intensity;
  uniform float u_edgeStrength;
  uniform float u_chromatic;
  uniform float u_bloom;
  uniform float u_grain;
  uniform float u_saturation;
  uniform float u_contrast;
  uniform float u_warmth;
  uniform float u_posterize;
  uniform int u_styleMode; // 0=cinematic,1=anime,2=cyberpunk,3=fantasy,4=studio,5=scifi
  uniform vec3 u_refTint;
  uniform float u_refMix;

  varying vec2 v_texCoord;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec3 adjustSaturation(vec3 color, float sat) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    return mix(vec3(luma), color, sat);
  }

  vec3 adjustContrast(vec3 color, float con) {
    return (color - 0.5) * con + 0.5;
  }

  float luminance(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    vec2 uv = v_texCoord;
    vec2 px = 1.0 / max(u_resolution, vec2(1.0));

    vec3 orig = texture2D(u_texture, uv).rgb;

    // Chromatic aberration offset
    vec2 centerVec = uv - 0.5;
    float caAmount = u_chromatic * 0.008 * u_intensity;
    float r = texture2D(u_texture, clamp(uv + centerVec * caAmount, 0.0, 1.0)).r;
    float g = orig.g;
    float b = texture2D(u_texture, clamp(uv - centerVec * caAmount, 0.0, 1.0)).b;
    vec3 color = vec3(r, g, b);

    // 3x3 neighborhood for bloom & Sobel edges
    vec3 tl = texture2D(u_texture, clamp(uv + vec2(-px.x, -px.y), 0.0, 1.0)).rgb;
    vec3 tc = texture2D(u_texture, clamp(uv + vec2(0.0, -px.y), 0.0, 1.0)).rgb;
    vec3 tr = texture2D(u_texture, clamp(uv + vec2(px.x, -px.y), 0.0, 1.0)).rgb;
    vec3 ml = texture2D(u_texture, clamp(uv + vec2(-px.x, 0.0), 0.0, 1.0)).rgb;
    vec3 mr = texture2D(u_texture, clamp(uv + vec2(px.x, 0.0), 0.0, 1.0)).rgb;
    vec3 bl = texture2D(u_texture, clamp(uv + vec2(-px.x, px.y), 0.0, 1.0)).rgb;
    vec3 bc = texture2D(u_texture, clamp(uv + vec2(0.0, px.y), 0.0, 1.0)).rgb;
    vec3 br = texture2D(u_texture, clamp(uv + vec2(px.x, px.y), 0.0, 1.0)).rgb;

    // Sobel edge magnitude
    float gx = -luminance(tl) - 2.0 * luminance(ml) - luminance(bl) + luminance(tr) + 2.0 * luminance(mr) + luminance(br);
    float gy = -luminance(tl) - 2.0 * luminance(tc) - luminance(tr) + luminance(bl) + 2.0 * luminance(bc) + luminance(br);
    float edge = clamp(sqrt(gx * gx + gy * gy) * 1.4, 0.0, 1.0);

    // Soft neighborhood bloom
    vec3 blur = (tl + tc + tr + ml + orig + mr + bl + bc + br) / 9.0;
    vec3 brightPass = max(blur - 0.55, 0.0) * 1.8;
    color += brightPass * u_bloom * u_intensity;

    // Posterization for Anime mode
    if (u_posterize > 1.0) {
      vec3 smoothC = mix(color, blur, 0.45);
      color = floor(smoothC * u_posterize + 0.5) / u_posterize;
    }

    // Style-specific color grading
    if (u_styleMode == 0) {
      // Cinematic: teal shadows, warm amber highlights + subtle letterbox feel via vignette
      float l = luminance(color);
      vec3 shadows = vec3(0.04, 0.14, 0.22);
      vec3 highlights = vec3(1.0, 0.88, 0.72);
      color = mix(color, mix(shadows, highlights, smoothstep(0.18, 0.88, l)), 0.24 * u_intensity);
    } else if (u_styleMode == 1) {
      // Anime: dark ink lines + vibrant cel pop
      float ink = smoothstep(0.24, 0.52, edge) * u_edgeStrength;
      color = mix(color, vec3(0.06, 0.05, 0.10), ink * 0.85);
    } else if (u_styleMode == 2) {
      // Cyberpunk: cyan & magenta neon split + glowing edges
      float l = luminance(color);
      vec3 cyberShadow = vec3(0.05, 0.18, 0.36);
      vec3 cyberMid = vec3(0.45, 0.10, 0.55);
      vec3 cyberHi = vec3(0.20, 0.92, 1.0);
      vec3 grad = mix(cyberShadow, cyberMid, smoothstep(0.15, 0.6, l));
      grad = mix(grad, cyberHi, smoothstep(0.65, 1.0, l));
      color = mix(color, grad, 0.42 * u_intensity);
      color += vec3(0.15, 0.75, 1.0) * edge * u_edgeStrength * 0.55;
      // Subtle scanline
      float scan = 0.96 + 0.04 * sin(uv.y * u_resolution.y * 1.2 + u_time * 3.0);
      color *= scan;
    } else if (u_styleMode == 3) {
      // Fantasy: bioluminescent violet-emerald glow
      float l = luminance(color);
      vec3 arcane = mix(vec3(0.10, 0.08, 0.28), vec3(0.32, 0.88, 0.75), smoothstep(0.25, 0.9, l));
      color = mix(color, arcane, 0.3 * u_intensity);
      color += vec3(0.48, 0.35, 0.95) * brightPass * 0.65 * u_intensity;
    } else if (u_styleMode == 5) {
      // Sci-Fi: cool cobalt precision + subtle HUD edge highlight
      color = mix(color, color * vec3(0.84, 0.96, 1.15), 0.45 * u_intensity);
      color += vec3(0.25, 0.72, 1.0) * edge * u_edgeStrength * 0.35;
    }

    // Reference image dominant palette tint
    if (u_refMix > 0.01) {
      float l = luminance(color);
      color = mix(color, u_refTint * (0.35 + 0.9 * l), u_refMix * 0.42);
    }

    // Global tone & warmth
    color = adjustSaturation(color, u_saturation);
    color = adjustContrast(color, u_contrast);
    color.r += u_warmth * 0.08;
    color.b -= u_warmth * 0.08;

    // Subtle cinematic vignette
    float dist = length(uv - 0.5);
    float vignette = smoothstep(0.85, 0.28, dist);
    color *= mix(1.0, vignette, 0.28 * u_intensity);

    // Organic film grain
    float n = (hash(uv * u_resolution + fract(u_time * 37.0)) - 0.5) * u_grain * 0.16;
    color += n;

    vec3 finalColor = clamp(mix(orig, color, clamp(u_intensity, 0.0, 1.0)), 0.0, 1.0);
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to allocate WebGL shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL shader compile error: ${info}`);
  }
  return shader;
}

function styleToInt(style: ShaderParams["style"]): number {
  switch (style) {
    case "cinematic":
      return 0;
    case "anime":
      return 1;
    case "cyberpunk":
      return 2;
    case "fantasy":
      return 3;
    case "studio":
      return 4;
    case "scifi":
      return 5;
  }
}

/**
 * Extracts an average dominant tint from a reference image data URL so the
 * local WebGL shader preview reflects reference image color direction.
 */
async function extractAverageColor(dataUrl: string): Promise<[number, number, number]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext("2d");
      if (!ctx) return resolve([0.5, 0.6, 0.9]);
      ctx.drawImage(img, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let r = 0,
        g = 0,
        b = 0;
      const count = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      resolve([r / count / 255, g / count / 255, b / count / 255]);
    };
    img.onerror = () => resolve([0.5, 0.6, 0.9]);
    img.src = dataUrl;
  });
}

export const localShaderProvider: MorphProvider = {
  id: "local-shader",
  label: "Preview Mode (Local WebGL Shader)",
  isGenerativeAI: false,
  costPerSecondUsd: 0,

  async connect(input: MediaStream, opts: ConnectOptions): Promise<MorphSession> {
    opts.onStatusChange?.("connecting", "Initializing local WebGL shader pipeline...");

    const video = document.createElement("video");
    video.srcObject = input;
    video.muted = true;
    video.playsInline = true;

    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        video.play().then(() => resolve()).catch(reject);
      };
      if (video.readyState >= 2) {
        onLoaded();
      } else {
        video.onloadedmetadata = onLoaded;
        video.onerror = () => reject(new Error("Failed to read input video stream"));
      }
    });

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });

    if (!gl) {
      throw new Error("WebGL is unavailable in this browser for Preview Mode.");
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!program) throw new Error("Failed to create WebGL program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`WebGL link error: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0]),
      gl.STATIC_DRAW
    );
    const texLoc = gl.getAttribLocation(program, "a_texCoord");
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const uniforms = {
      res: gl.getUniformLocation(program, "u_resolution"),
      time: gl.getUniformLocation(program, "u_time"),
      intensity: gl.getUniformLocation(program, "u_intensity"),
      edge: gl.getUniformLocation(program, "u_edgeStrength"),
      chromatic: gl.getUniformLocation(program, "u_chromatic"),
      bloom: gl.getUniformLocation(program, "u_bloom"),
      grain: gl.getUniformLocation(program, "u_grain"),
      saturation: gl.getUniformLocation(program, "u_saturation"),
      contrast: gl.getUniformLocation(program, "u_contrast"),
      warmth: gl.getUniformLocation(program, "u_warmth"),
      posterize: gl.getUniformLocation(program, "u_posterize"),
      styleMode: gl.getUniformLocation(program, "u_styleMode"),
      refTint: gl.getUniformLocation(program, "u_refTint"),
      refMix: gl.getUniformLocation(program, "u_refMix"),
    };

    let currentLook: ResolvedLook = opts.initialLook;
    let refTint: [number, number, number] = [0.5, 0.6, 0.9];
    let refMix = 0;

    if (currentLook.referenceImageDataUrl) {
      refTint = await extractAverageColor(currentLook.referenceImageDataUrl);
      refMix = 1;
    }

    let running = true;
    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = () => {
      if (!running) return;

      if (video.readyState >= 2) {
        if (video.videoWidth > 0 && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          gl.viewport(0, 0, canvas.width, canvas.height);
        }

        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

        const p = currentLook.shaderParams;
        gl.uniform2f(uniforms.res, canvas.width, canvas.height);
        gl.uniform1f(uniforms.time, (performance.now() - startTime) / 1000);
        gl.uniform1f(uniforms.intensity, p.intensity);
        gl.uniform1f(uniforms.edge, p.edgeStrength);
        gl.uniform1f(uniforms.chromatic, p.chromaticAberration);
        gl.uniform1f(uniforms.bloom, p.bloom);
        gl.uniform1f(uniforms.grain, p.filmGrain);
        gl.uniform1f(uniforms.saturation, p.saturation);
        gl.uniform1f(uniforms.contrast, p.contrast);
        gl.uniform1f(uniforms.warmth, p.warmth);
        gl.uniform1f(uniforms.posterize, p.posterizeLevels);
        gl.uniform1i(uniforms.styleMode, styleToInt(p.style));
        gl.uniform3f(uniforms.refTint, refTint[0], refTint[1], refTint[2]);
        gl.uniform1f(uniforms.refMix, refMix);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    gl.viewport(0, 0, canvas.width, canvas.height);
    renderFrame();

    const output = canvas.captureStream(30);
    opts.onStatusChange?.("live", "Preview shader running locally (0 credits)");

    return {
      providerId: "local-shader",
      modelId: "webgl-preview",
      output,
      async setLook(look: ResolvedLook) {
        currentLook = look;
        if (look.referenceImageDataUrl) {
          refTint = await extractAverageColor(look.referenceImageDataUrl);
          refMix = 1;
        } else {
          refMix = 0;
        }
      },
      stop() {
        running = false;
        cancelAnimationFrame(rafId);
        output.getTracks().forEach((t) => t.stop());
        video.srcObject = null;
        gl.deleteTexture(texture);
        gl.deleteBuffer(posBuffer);
        gl.deleteBuffer(texBuffer);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        opts.onStatusChange?.("disconnected", "Preview session stopped");
      },
    };
  },
};
