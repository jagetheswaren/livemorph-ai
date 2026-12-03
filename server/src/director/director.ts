import {
  BUILTIN_PRESETS,
  MorphStackSchema,
  type MorphStack,
  type ShaderStyle,
} from "@livemorph/shared";
import { env } from "../config/env.js";

export interface DirectorResult {
  stack: MorphStack;
  rationale: string;
  source: "llm" | "rule-engine";
}

const SYSTEM_PROMPT = `You are the LiveMorph AI Director.
Turn the user's creative idea into a MorphStack JSON object with:
- "name": concise 2-4 word scene title
- "description": short 1 sentence summary
- "recommendedModel": one of "lucy-2.6", "lucy-2.5", "lucy-restyle-2", "lucy-vton-3.6"
- "layers": array of 3 objects, each with:
  - "kind": "base", "mood", or "detail"
  - "label": short 2-3 word label
  - "prompt": rich visual transformation prompt under 240 characters
  - "intensity": number between 0.2 and 0.95
  - "shaderStyle": optional (for base layer) one of "cinematic", "anime", "cyberpunk", "fantasy", "studio", "scifi"
- "rationale": 1 concise sentence explaining why this visual plan fits.

Return JSON ONLY matching { "stack": MorphStack, "rationale": string }.`;

export interface EnhanceResult {
  enhancedPrompt: string;
  source: "llm" | "rule-engine";
}

export async function enhanceSinglePrompt(
  prompt: string,
  kind: "base" | "mood" | "detail"
): Promise<EnhanceResult> {
  const clean = prompt.trim();
  if (env.openAiApiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openAiModel,
          temperature: 0.65,
          messages: [
            {
              role: "system",
              content: `You are Prompt Copilot for a real-time generative video studio. Rewrite the user's ${kind} layer prompt into a vivid, concise visual prompt under 220 characters. Return only the improved prompt text, no quotes.`,
            },
            { role: "user", content: clean },
          ],
        }),
      });
      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const out = json.choices?.[0]?.message?.content?.trim();
        if (out) {
          return { enhancedPrompt: out.slice(0, 280), source: "llm" };
        }
      }
    } catch {
      // Fallback below
    }
  }

  const suffixByKind: Record<"base" | "mood" | "detail", string> = {
    base: "preserving natural facial expression and fluid motion with crisp art-directed environment detail",
    mood: "with balanced volumetric lighting, rich tonal contrast, and atmospheric depth",
    detail: "featuring clean 35mm optical clarity, subtle highlight halation, and tactile surface texture",
  };

  const enhanced =
    clean.length > 90
      ? clean
      : `${clean.replace(/[.]+$/, "")}, ${suffixByKind[kind]}`.slice(0, 280);

  return { enhancedPrompt: enhanced, source: "rule-engine" };
}

export async function generateDirectorPlan(
  idea: string,
  currentModel?: string
): Promise<DirectorResult> {
  if (env.openAiApiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: env.openAiModel,
          temperature: 0.7,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `Creative idea: "${idea}"` },
          ],
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsedJson = JSON.parse(content) as {
            stack?: unknown;
            rationale?: string;
          };
          const validatedStack = MorphStackSchema.parse(parsedJson.stack);
          return {
            stack: validatedStack,
            rationale:
              typeof parsedJson.rationale === "string"
                ? parsedJson.rationale
                : "Composed by LiveMorph LLM Director.",
            source: "llm",
          };
        }
      }
    } catch (err) {
      console.warn(
        "[director] LLM fallback to rule engine:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  return composeDeterministicStack(idea, currentModel);
}

function composeDeterministicStack(idea: string, currentModel?: string): DirectorResult {
  const lower = idea.toLowerCase();

  let matchedStyle: ShaderStyle = "cinematic";
  let basePreset = BUILTIN_PRESETS[2]; // Blockbuster trailer default

  if (/gaming|cyber|neon|blade|tokyo|streamer|rgb|futuristic/.test(lower)) {
    matchedStyle = "cyberpunk";
    basePreset = BUILTIN_PRESETS[0];
  } else if (/anime|manga|ghibli|cartoon|cel|drawn|illustration/.test(lower)) {
    matchedStyle = "anime";
    basePreset = BUILTIN_PRESETS[1];
  } else if (/fantasy|magic|forest|wizard|enchant|dragon|castle|dream/.test(lower)) {
    matchedStyle = "fantasy";
    basePreset = BUILTIN_PRESETS[3];
  } else if (/space|sci-?fi|starship|mars|alien|orbital|robot|station/.test(lower)) {
    matchedStyle = "scifi";
    basePreset = BUILTIN_PRESETS[4];
  } else if (/studio|podcast|clean|office|interview|minimal|pro/.test(lower)) {
    matchedStyle = "studio";
    basePreset = BUILTIN_PRESETS[5];
  }

  const cleanIdea = idea.trim().replace(/[.!?]+$/, "");
  const titleWords = cleanIdea
    .split(/\s+/)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  const isWarm = /sunset|golden|warm|fire|amber|cozy/.test(lower);
  const isNight = /night|dark|rain|midnight|noir|moody/.test(lower);

  const stack = MorphStackSchema.parse({
    name: titleWords || basePreset.name,
    description: `Directed from: "${cleanIdea}"`,
    recommendedModel: currentModel || basePreset.recommendedModel,
    layers: [
      {
        id: `dir-base-${Date.now()}`,
        kind: "base",
        label: "Directed Scene",
        prompt: `Transform the scene to embody: ${cleanIdea}, maintaining natural subject motion and clear facial expression`,
        intensity: 0.85,
        shaderStyle: matchedStyle,
      },
      {
        id: `dir-mood-${Date.now()}`,
        kind: "mood",
        label: isWarm ? "Warm Atmosphere" : isNight ? "Nocturnal Contrast" : "Signature Lighting",
        prompt: isWarm
          ? "rich golden volumetric key light with soft amber atmospheric bounce"
          : isNight
          ? "dramatic nocturnal rim lighting with deep shadows and glowing practical accents"
          : basePreset.stack.layers[1]?.prompt ?? "cinematic directional studio lighting",
        intensity: 0.68,
      },
      {
        id: `dir-detail-${Date.now()}`,
        kind: "detail",
        label: "Optics & Texture",
        prompt:
          basePreset.stack.layers[2]?.prompt ??
          "crisp 35mm cinema depth of field and subtle organic texture",
        intensity: 0.5,
      },
    ],
  });

  return {
    stack,
    rationale: `Selected ${basePreset.category} visual grammar (${stack.recommendedModel}) with layered subject transformation, lighting mood, and lens optics.`,
    source: "rule-engine",
  };
}
