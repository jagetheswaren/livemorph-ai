import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILTIN_GARMENTS,
  BUILTIN_PRESETS,
  buildOutfitPrompt,
  buildTryOnPrompt,
  resolvePrompt,
} from "../dist/index.js";

test("resolvePrompt sorts layers strongest-first and prefixes strongly above 0.75", () => {
  const prompt = resolvePrompt({
    name: "Test Stack",
    layers: [
      { kind: "detail", label: "Grain", prompt: "35mm film grain", intensity: 0.4 },
      { kind: "base", label: "Cyberpunk", prompt: "cyberpunk neon city", intensity: 0.9 },
      { kind: "mood", label: "Rain", prompt: "rainy reflections", intensity: 0.6 },
    ],
  });

  assert.equal(
    prompt,
    "strongly cyberpunk neon city, rainy reflections, 35mm film grain"
  );
});

test("buildTryOnPrompt generates structured clothing substitution prompt", () => {
  const p = buildTryOnPrompt({
    name: "Silk Slip Dress",
    category: "dress",
    color: "coral",
    material: "silk",
    fit: "tailored",
  });
  assert.match(p, /Substitute the person's current outfit with a tailored coral silk Silk Slip Dress/);
});

test("buildOutfitPrompt combines two garments", () => {
  const [dress, jacket] = BUILTIN_GARMENTS;
  const p = buildOutfitPrompt(dress, jacket);
  assert.match(p, new RegExp(dress.name));
  assert.match(p, new RegExp(jacket.name));
});

test("BUILTIN_PRESETS and BUILTIN_GARMENTS are valid and non-empty", () => {
  assert.ok(BUILTIN_PRESETS.length >= 6);
  assert.ok(BUILTIN_GARMENTS.length >= 6);
});
