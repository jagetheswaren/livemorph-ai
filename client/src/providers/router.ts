import { decartProvider } from "./decart";
import { localShaderProvider } from "./localShader";
import type { MorphProvider, ProviderId } from "./types";

const PROVIDERS: Record<ProviderId, MorphProvider> = {
  "local-shader": localShaderProvider,
  decart: decartProvider,
};

export function getProvider(id: ProviderId): MorphProvider {
  return PROVIDERS[id] ?? localShaderProvider;
}

export function listProviders(): MorphProvider[] {
  return [localShaderProvider, decartProvider];
}
