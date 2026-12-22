import * as THREE from "three";
import { type OriginalTextureCapabilities } from "../../original/originalTextures";
import type { OriginalBundleStore } from "../../original/originalBundleStore";
import type { OfficialMaterialState } from "../official/officialMaterialState";
export declare const WATER_EYE_BUNDLE = "live_pv/model/character_settings/water_eye_preset";
type EyePreset = {
    values: [string, number][];
    texture: THREE.Texture | null;
};
export type MvWaterEyePresets = Map<string, EyePreset[]>;
export declare function loadWaterEyePresets(store: OriginalBundleStore, caps: OriginalTextureCapabilities): Promise<MvWaterEyePresets>;
export declare function applyWaterEyePreset(states: readonly OfficialMaterialState[], preset?: EyePreset[]): void;
export {};
