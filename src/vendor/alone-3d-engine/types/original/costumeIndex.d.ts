import type { HeadHairCompatibility, PartRegistryEntry, RuntimeRole } from "../parts/runtimePartComposer";
import { type Model3dMotionEntry } from "./model3dMotion";
export type MasterCostume3d = {
    id: number;
    costume3dGroupId: number;
    costume3dType?: string;
    name: string;
    partType: string;
    colorId: number;
    colorName: string;
    characterId: number;
    assetbundleName: string;
};
export type MasterCostume3dModel = {
    id: number;
    costume3dId: number;
    unit?: string | null;
    assetbundleName?: string | null;
    headCostume3dAssetbundleType?: string | null;
    colorAssetbundleName?: string | null;
    part?: string | null;
    thumbnailAssetbundleName?: string | null;
};
export type MasterCharacter3d = {
    id: number;
    characterType: string;
    characterId: number;
    unit: string | null;
    name: string;
    headCostume3dId: number;
    hairCostume3dId: number;
    bodyCostume3dId: number;
};
export type MasterGameCharacter = {
    id: number;
    figure: string;
    breastSize: string;
    height: number;
    supportUnitType?: string;
    unit?: string;
};
export type MasterGameCharacterUnit = {
    id: number;
    gameCharacterId: number;
    unit: string;
    skinColorCode: string;
    skinShadowColorCode1: string;
    skinShadowColorCode2: string;
};
export type MasterGameCharacterUnit3dMotion = {
    id: number;
    gameCharacterUnitId: number;
    motionType: string;
    assetbundleName: string;
};
export type MasterModelPattern = {
    unit?: string | null;
    headCostume3dId: number;
    hairCostume3dId: number;
};
export declare function costumeShopUnits(master: Pick<CostumeMaster, "gameCharacters" | "gameCharacterUnits">, characterId: number): string[];
export type CostumeMaster = {
    costume3ds: MasterCostume3d[];
    costume3dModels: MasterCostume3dModel[];
    character3ds: MasterCharacter3d[];
    gameCharacters: MasterGameCharacter[];
    gameCharacterUnits: MasterGameCharacterUnit[];
    gameCharacterUnit3dMotions?: MasterGameCharacterUnit3dMotion[];
    costume3dModelNotAvailablePatterns: MasterModelPattern[];
    costume3dModelDefaultHairs: MasterModelPattern[];
    version?: string;
};
export type OriginalRegistryEntry = PartRegistryEntry & {
    attachNode?: string | null;
    presetAlias?: boolean;
};
export declare const SPECIAL_HEAD_TYPES: readonly ["head_all", "head_front", "head_back"];
export declare function resolveFaceBundle(exists: (name: string) => boolean, bundleName: string, headType?: string | null): string | null;
export declare function buildPartRegistry(master: CostumeMaster, exists: (name: string) => boolean): OriginalRegistryEntry[];
export declare function buildHeadHairCompatibility(master: CostumeMaster): HeadHairCompatibility;
export type CommonMaster = {
    version?: string;
    gameCharacters: MasterGameCharacter[];
    gameCharacterUnits: MasterGameCharacterUnit[];
    gameCharacterUnit3dMotions: MasterGameCharacterUnit3dMotion[];
};
export type CharacterMaster = Pick<CostumeMaster, "costume3ds" | "costume3dModels" | "character3ds" | "costume3dModelNotAvailablePatterns" | "costume3dModelDefaultHairs">;
export declare function commonMaster(master: CostumeMaster): CommonMaster;
export declare function characterMaster(master: CostumeMaster, characterId: number): CharacterMaster;
export declare function buildRole(common: CommonMaster, character: CharacterMaster, characterId: number, unit: string | null): RuntimeRole;
export type RoleIndex = {
    masterVersion: string;
    role: RuntimeRole;
    units: string[];
    motions: Model3dMotionEntry[];
    registry: OriginalRegistryEntry[];
    compatibility: HeadHairCompatibility;
};
export declare function buildRoleIndex(common: CommonMaster, character: CharacterMaster, characterId: number, unit: string | null, exists: (name: string) => boolean): RoleIndex;
