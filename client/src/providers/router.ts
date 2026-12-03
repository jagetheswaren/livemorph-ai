import { decartProvider } from "./decart";
import { localShaderProvider } from "./localShader";
import { mediapipeFitProvider } from "./mediapipeFit";
import type { MorphProvider, ProviderId } from "./types";

const PROVIDERS: Record<ProviderId, MorphProvider> = {
  "local-shader": localShaderProvider,
  "mediapipe-fit": mediapipeFitProvider,
  decart: decartProvider,
};

export function getProvider(id: ProviderId): MorphProvider {
  return PROVIDERS[id] ?? mediapipeFitProvider;
}

export function listProviders(): MorphProvider[] {
  return [mediapipeFitProvider, decartProvider, localShaderProvider];
}
