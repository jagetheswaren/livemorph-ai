import { z } from "zod";

export const GarmentCategorySchema = z.enum([
  "dress",
  "top",
  "jacket",
  "headwear",
  "eyewear",
]);
export type GarmentCategory = z.infer<typeof GarmentCategorySchema>;

export const GarmentItemSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  category: GarmentCategorySchema,
  color: z.string().min(1).max(40),
  material: z.string().min(1).max(40),
  fit: z.string().min(1).max(40),
  prompt: z.string().min(5).max(300),
  imageDataUrl: z.string().min(10),
  accentHex: z.string().max(16).optional(),
  isCustom: z.boolean().optional(),
});
export type GarmentItem = z.infer<typeof GarmentItemSchema>;

export const CreateGarmentSchema = GarmentItemSchema.omit({ id: true }).extend({
  id: z.string().max(80).optional(),
});
export type CreateGarmentInput = z.infer<typeof CreateGarmentSchema>;

export function buildTryOnPrompt(item: Pick<GarmentItem, "category" | "color" | "material" | "fit" | "name">): string {
  if (item.category === "headwear") {
    return `Add a ${item.color} ${item.material} ${item.name} onto the person's head, preserving natural face, hair, and lighting.`;
  }
  if (item.category === "eyewear") {
    return `Place ${item.color} ${item.material} ${item.name} naturally on the person's face, keeping original skin tone and lighting.`;
  }
  if (item.category === "dress") {
    return `Substitute the person's current outfit with a ${item.fit} ${item.color} ${item.material} ${item.name}, preserving natural pose, face, and room lighting.`;
  }
  if (item.category === "jacket") {
    return `Layer a ${item.fit} ${item.color} ${item.material} ${item.name} over the person's upper body, preserving natural face, hands, and realistic fabric drape.`;
  }
  return `Substitute the person's current top with a ${item.fit} ${item.color} ${item.material} ${item.name}, maintaining realistic folds, face identity, and ambient light.`;
}

export function buildOutfitPrompt(top: GarmentItem, outerOrSecond: GarmentItem): string {
  return `Dress the person in a ${top.fit} ${top.color} ${top.material} ${top.name} paired with a ${outerOrSecond.fit} ${outerOrSecond.color} ${outerOrSecond.material} ${outerOrSecond.name}, keeping natural face and lighting.`;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const BUILTIN_GARMENTS: GarmentItem[] = [
  {
    id: "atelier-silk-dress",
    name: "Coral Silk Slip Dress",
    category: "dress",
    color: "terracotta coral",
    material: "bias-cut silk",
    fit: "fluid tailored",
    accentHex: "#FF5A3C",
    prompt: "Substitute the person's current outfit with a fluid tailored terracotta coral bias-cut silk slip dress, preserving natural pose, face, and lighting.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <path d="M188 94 L196 172 L316 172 L324 94" stroke="#E04E33" stroke-width="6" stroke-linecap="round"/>
        <path d="M174 172 C166 254 140 370 124 440 L388 440 C372 370 346 254 338 172 C300 192 212 192 174 172 Z" fill="#F05A3F" stroke="#C9412A" stroke-width="4"/>
      </svg>
    `),
  },
  {
    id: "obsidian-moto-jacket",
    name: "Charcoal Moto Jacket",
    category: "jacket",
    color: "matte charcoal",
    material: "grain leather",
    fit: "cropped structured",
    accentHex: "#27272A",
    prompt: "Substitute the person's current top with a cropped structured matte charcoal grain leather moto jacket, maintaining natural face, hands, and realistic fabric drape.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <path d="M162 104 L88 196 L118 360 L166 352 L166 224 L170 404 L342 404 L346 224 L346 352 L394 360 L424 196 L350 104 L294 92 L256 134 L218 92 Z" fill="#27272A" stroke="#111111" stroke-width="4"/>
        <path d="M256 134 L256 404" stroke="#71717A" stroke-width="4" stroke-dasharray="8 8"/>
      </svg>
    `),
  },
  {
    id: "ivory-linen-overshirt",
    name: "Ivory Linen Overshirt",
    category: "top",
    color: "warm ivory",
    material: "woven linen",
    fit: "relaxed boxy",
    accentHex: "#D6CFC2",
    prompt: "Substitute the person's current top with a relaxed boxy warm ivory woven linen overshirt, maintaining realistic folds, face identity, and ambient light.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <path d="M178 102 L98 176 L132 328 L178 320 L178 212 L178 412 L334 412 L334 212 L334 320 L380 328 L414 176 L334 102 L290 86 L256 118 L222 86 Z" fill="#F2ECE1" stroke="#BEB5A6" stroke-width="4"/>
        <line x1="256" y1="118" x2="256" y2="412" stroke="#BEB5A6" stroke-width="3"/>
      </svg>
    `),
  },
  {
    id: "midnight-velvet-gown",
    name: "Navy Velvet Dress",
    category: "dress",
    color: "deep navy blue",
    material: "crushed velvet",
    fit: "sculpted midi",
    accentHex: "#1E3A8A",
    prompt: "Substitute the person's current outfit with a sculpted midi deep navy blue crushed velvet dress, preserving natural pose, face, and room lighting.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <path d="M192 94 L154 180 C154 246 116 362 102 444 L410 444 C396 362 358 246 358 180 L320 94 L286 114 L256 150 L226 114 Z" fill="#1E3A8A" stroke="#172554" stroke-width="4"/>
      </svg>
    `),
  },
  {
    id: "atelier-trench-coat",
    name: "Sandstone Trench Coat",
    category: "jacket",
    color: "warm sandstone",
    material: "gabardine cotton",
    fit: "belted tailored",
    accentHex: "#C7A67B",
    prompt: "Substitute the person's current outerwear with a belted tailored warm sandstone gabardine cotton trench coat, preserving natural face and fabric drape.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <path d="M178 88 L94 170 L124 352 L166 344 L166 226 L154 440 L358 440 L346 226 L346 344 L388 352 L418 170 L334 88 L290 80 L256 122 L222 80 Z" fill="#C7A67B" stroke="#9B7C54" stroke-width="4"/>
        <rect x="158" y="252" width="196" height="20" rx="4" fill="#8C6D46"/>
      </svg>
    `),
  },
  {
    id: "editorial-acetate-frames",
    name: "Amber Rim Eyewear",
    category: "eyewear",
    color: "tortoiseshell amber",
    material: "sculpted acetate",
    fit: "sleek editorial",
    accentHex: "#D97706",
    prompt: "Add sleek editorial tortoiseshell amber sculpted acetate eyewear to the person's face, keeping original skin tone and lighting.",
    imageDataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
        <rect width="512" height="512" fill="#FFFFFF"/>
        <rect x="82" y="210" width="144" height="94" rx="18" fill="#FEF3C7" fill-opacity="0.4" stroke="#B45309" stroke-width="10"/>
        <rect x="286" y="210" width="144" height="94" rx="18" fill="#FEF3C7" fill-opacity="0.4" stroke="#B45309" stroke-width="10"/>
        <path d="M226 244 C244 232 268 232 286 244" stroke="#B45309" stroke-width="10"/>
      </svg>
    `),
  },
];
