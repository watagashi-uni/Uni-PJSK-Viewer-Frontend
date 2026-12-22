import type { RuntimeRole } from "../parts/runtimePartComposer";
import type { HarukiCostumeShopContent, HarukiCostumeSource } from "./originalContent";
import type { Model3dMotionEntry } from "./model3dMotion";
export type HarukiRolePart = {
    costume3dId: number;
    characterId: number;
    partType: string;
    unit: string | null;
    status: "ready" | "empty" | "missing";
    packagePath: string;
    headCostume3dAssetbundleType: string | null;
    name: string | null;
    colorId: number | null;
    colorName: string | null;
    costume3dGroupId: number | null;
    thumbnailAssetbundleName: string | null;
};
export type HarukiRoleParts = {
    role: RuntimeRole;
    units: string[];
    parts: HarukiRolePart[];
    notAvailablePatterns: {
        headCostume3dId: number;
        hairCostume3dId: number;
    }[];
    motions: Model3dMotionEntry[];
    defaultHairs: {
        headCostume3dId: number;
        hairCostume3dId: number;
    }[];
    sources: HarukiCostumeSource[];
};
export declare function listRoleParts(content: HarukiCostumeShopContent, roleId: string): Promise<HarukiRoleParts>;
export type HarukiDefaultOutfit = {
    unit: string;
    bodyCostume3dId: number;
    preset: boolean;
    name: string | null;
    thumbnailAssetbundleName: string | null;
};
export declare function listDefaultOutfits(content: HarukiCostumeShopContent, characterId: number): Promise<HarukiDefaultOutfit[]>;
