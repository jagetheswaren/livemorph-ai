import type { MorphStack, ShaderStyle } from "./look.js";

export interface StylePreset {
  id: string;
  name: string;
  category: "Cinematic" | "Anime" | "Cyberpunk" | "Fantasy" | "Studio" | "Sci-Fi";
  tagline: string;
  shaderStyle: ShaderStyle;
  accentColor: string;
  recommendedModel: string;
  stack: MorphStack;
}

export const BUILTIN_PRESETS: StylePreset[] = [
  {
    id: "neo-tokyo-2099",
    name: "Neo-Tokyo 2099",
    category: "Cyberpunk",
    tagline: "Rain-slicked holograms, magenta/cyan rim lighting & anamorphic lens flare",
    shaderStyle: "cyberpunk",
    accentColor: "#38bdf8",
    recommendedModel: "lucy-2.6",
    stack: {
      id: "neo-tokyo-2099",
      name: "Neo-Tokyo 2099",
      description: "Cyberpunk portrait and room transformation with volumetric neon haze.",
      recommendedModel: "lucy-2.6",
      layers: [
        {
          id: "base-cyber",
          kind: "base",
          label: "Cybernetic Subject",
          prompt: "Transform the subject and surroundings into a futuristic cyberpunk scene with sleek techwear and reflective surfaces",
          intensity: 0.85,
          shaderStyle: "cyberpunk",
        },
        {
          id: "mood-rain",
          kind: "mood",
          label: "Neon Rain Night",
          prompt: "dramatic cyan and magenta neon rim lighting with midnight atmospheric mist",
          intensity: 0.72,
        },
        {
          id: "detail-anamorphic",
          kind: "detail",
          label: "Anamorphic Optics",
          prompt: "subtle holographic signage reflections and crisp 35mm cinema depth of field",
          intensity: 0.55,
        },
      ],
    },
  },
  {
    id: "studio-ghibli-cell",
    name: "Cel-Shaded Anime",
    category: "Anime",
    tagline: "Hand-painted anime film frames, expressive linework & soft sunlit bounce",
    shaderStyle: "anime",
    accentColor: "#a78bfa",
    recommendedModel: "lucy-restyle-2",
    stack: {
      id: "studio-ghibli-cell",
      name: "Cel-Shaded Anime",
      description: "Turn live video into an animated feature film with clean ink contours.",
      recommendedModel: "lucy-restyle-2",
      layers: [
        {
          id: "base-anime",
          kind: "base",
          label: "Anime Keyframe",
          prompt: "Turn this entire scene into a hand-drawn cinematic anime movie with expressive ink linework and cel shading",
          intensity: 0.9,
          shaderStyle: "anime",
        },
        {
          id: "mood-sky",
          kind: "mood",
          label: "Golden Afternoon",
          prompt: "warm nostalgic golden hour lighting with painterly pastel highlights",
          intensity: 0.65,
        },
        {
          id: "detail-sakura",
          kind: "detail",
          label: "Painterly Texture",
          prompt: "delicate watercolor background detail and soft drifting ambient light motes",
          intensity: 0.45,
        },
      ],
    },
  },
  {
    id: "blockbuster-trailer",
    name: "Movie Trailer Grade",
    category: "Cinematic",
    tagline: "Teal-and-orange 65mm blockbuster grading with atmospheric depth",
    shaderStyle: "cinematic",
    accentColor: "#60a5fa",
    recommendedModel: "lucy-2.6",
    stack: {
      id: "blockbuster-trailer",
      name: "Movie Trailer Grade",
      description: "High-contrast theatrical cinema aesthetic with rich shadow roll-off.",
      recommendedModel: "lucy-2.6",
      layers: [
        {
          id: "base-cinema",
          kind: "base",
          label: "65mm Film Look",
          prompt: "Transform the scene into a big-budget cinematic movie frame shot on 65mm film with shallow depth of field",
          intensity: 0.8,
          shaderStyle: "cinematic",
        },
        {
          id: "mood-dramatic",
          kind: "mood",
          label: "Theatrical Contrast",
          prompt: "dramatic directional key light with deep shadows and subtle amber highlights",
          intensity: 0.7,
        },
        {
          id: "detail-grain",
          kind: "detail",
          label: "Kodak Halation",
          prompt: "fine organic 35mm film grain and gentle highlight halation",
          intensity: 0.5,
        },
      ],
    },
  },
  {
    id: "astral-forest",
    name: "Astral Fantasy",
    category: "Fantasy",
    tagline: "Bioluminescent flora, arcane embers & enchanted twilight atmosphere",
    shaderStyle: "fantasy",
    accentColor: "#818cf8",
    recommendedModel: "lucy-restyle-2",
    stack: {
      id: "astral-forest",
      name: "Astral Fantasy",
      description: "Immersive high-fantasy environment transformation.",
      recommendedModel: "lucy-restyle-2",
      layers: [
        {
          id: "base-fantasy",
          kind: "base",
          label: "Arcane Realm",
          prompt: "Transform the environment into an enchanted fantasy sanctuary with ancient carved stone and glowing botanical vines",
          intensity: 0.85,
          shaderStyle: "fantasy",
        },
        {
          id: "mood-ethereal",
          kind: "mood",
          label: "Twilight Glow",
          prompt: "ethereal bioluminescent violet and emerald ambient glow",
          intensity: 0.72,
        },
        {
          id: "detail-embers",
          kind: "detail",
          label: "Floating Spores",
          prompt: "luminous floating golden dust particles and mystical volumetric rays",
          intensity: 0.52,
        },
      ],
    },
  },
  {
    id: "orbital-command",
    name: "Orbital Sci-Fi Deck",
    category: "Sci-Fi",
    tagline: "Clean spacecraft bridge architecture, crisp telemetry glass & starlight",
    shaderStyle: "scifi",
    accentColor: "#38bdf8",
    recommendedModel: "lucy-2.6",
    stack: {
      id: "orbital-command",
      name: "Orbital Sci-Fi Deck",
      description: "Transforms everyday rooms into an orbital observation deck.",
      recommendedModel: "lucy-2.6",
      layers: [
        {
          id: "base-scifi",
          kind: "base",
          label: "Starship Bridge",
          prompt: "Replace the room background with a sleek minimalist spacecraft command deck overlooking a distant nebula",
          intensity: 0.84,
          shaderStyle: "scifi",
        },
        {
          id: "mood-cold",
          kind: "mood",
          label: "Cool Starlight",
          prompt: "clean cool blue instrument bounce lighting and high-precision contrast",
          intensity: 0.62,
        },
        {
          id: "detail-hud",
          kind: "detail",
          label: "Glass Telemetry",
          prompt: "subtle translucent glass console reflections",
          intensity: 0.4,
        },
      ],
    },
  },
  {
    id: "editorial-keylight",
    name: "Editorial Pro Studio",
    category: "Studio",
    tagline: "Acoustic-treated creator set, softbox key lighting & balanced skin tones",
    shaderStyle: "studio",
    accentColor: "#94a3b8",
    recommendedModel: "lucy-2.5",
    stack: {
      id: "editorial-keylight",
      name: "Editorial Pro Studio",
      description: "Clean broadcast studio upgrade keeping subject realism intact.",
      recommendedModel: "lucy-2.5",
      layers: [
        {
          id: "base-studio",
          kind: "base",
          label: "Broadcast Set",
          prompt: "Upgrade the room into a sleek modern creative studio with dark acoustic panels and minimalist practical lamps",
          intensity: 0.75,
          shaderStyle: "studio",
        },
        {
          id: "mood-softbox",
          kind: "mood",
          label: "Softbox Key",
          prompt: "balanced flattering softbox key lighting with gentle warm rim accent",
          intensity: 0.65,
        },
        {
          id: "detail-bokeh",
          kind: "detail",
          label: "Prime Lens Bokeh",
          prompt: "creamy 50mm f/1.4 background bokeh",
          intensity: 0.48,
        },
      ],
    },
  },
];

export const EXAMPLE_PROMPTS = [
  "Turn the scene into a cinematic movie.",
  "Transform the environment into a futuristic cyberpunk city.",
  "Create an animated cel-shaded illustration style.",
  "Transform the scene into an enchanted fantasy world.",
  "Change the environment to a professional broadcast studio.",
  "Create a sleek orbital science-fiction atmosphere.",
];
