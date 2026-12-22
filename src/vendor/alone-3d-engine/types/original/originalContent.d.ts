import type { HarukiOriginalAssetBundleElement, HarukiOriginalBytesSource } from "../mv/HarukiMvBridge";
import type { MasterCharacter3d, MasterCostume3d, MasterCostume3dModel, MasterGameCharacter, MasterGameCharacterUnit, MasterGameCharacterUnit3dMotion, MasterModelPattern } from "./costumeIndex";
export type { HarukiOriginalAssetBundleElement, HarukiOriginalBytesSource };
export type HarukiCostumeSource = {
    costume3dId: number;
    source: string;
    cardSupply?: "normal" | "limited";
    originCharacterId?: number;
    year?: number;
    regions?: string[];
    releaseAt?: number;
};
export type HarukiCostumeMasterData = {
    version?: string;
    gameCharacters: MasterGameCharacter[];
    gameCharacterUnits: MasterGameCharacterUnit[];
    gameCharacterUnit3dMotions: MasterGameCharacterUnit3dMotion[];
    character3ds: MasterCharacter3d[];
    costume3ds: MasterCostume3d[];
    costume3dModels: MasterCostume3dModel[];
    costume3dModelNotAvailablePatterns: MasterModelPattern[];
    costume3dModelDefaultHairs: MasterModelPattern[];
    costume3dSources?: HarukiCostumeSource[];
};
export type HarukiCostumeShopContent = {
    onBundleIndex?: (index: import("../engine/official/unityDrawSort").BundleIndex) => void;
    assetBundleInfo: HarukiOriginalBytesSource;
    provideBundle(bundle: HarukiOriginalAssetBundleElement, context: {
        version: string;
        signal: AbortSignal;
    }): HarukiOriginalBytesSource | Promise<HarukiOriginalBytesSource>;
    provideMasterData(characterId: number): HarukiCostumeMasterData | Promise<HarukiCostumeMasterData>;
    archiveBackgroundBaseUrl?: string;
};
export declare function readOriginalBytes(source: HarukiOriginalBytesSource, signal?: AbortSignal): Promise<ArrayBuffer>;
