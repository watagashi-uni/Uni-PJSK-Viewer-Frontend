import type { HarukiCostumeShopContent } from "../original/originalContent";
export type HarukiRenderRecipe = {
    roleId: string;
    bodyCostume3dId: number;
    headCostume3dId: number;
    headPackagePath?: string | null;
    hairCostume3dId: number;
    headOptionalCostume3dId?: number | null;
    motionRoleId?: string | null;
    motionType?: HarukiMotionType | null;
    hairFromCharacterId?: number | null;
    hairFromCostume3dId?: number | null;
    headFromCharacterId?: number | null;
    bodyFromCharacterId?: number | null;
    bodyFromUnit?: string | null;
    bodyFromCostume3dId?: number | null;
};
export type HarukiMotionType = "costume" | "result" | "preview";
export type HarukiRuntimeRenderRecipe = HarukiRenderRecipe & {
    content: HarukiCostumeShopContent;
};
export type NormalizedHarukiRenderRecipe = {
    roleId: string;
    bodyCostume3dId: number;
    headCostume3dId: number;
    headPackagePath: string | null;
    hairCostume3dId: number;
    headOptionalCostume3dId: number | null;
    motionRoleId: string | null;
    motionType: HarukiMotionType;
    hairFromCharacterId: number | null;
    hairFromCostume3dId: number | null;
    headFromCharacterId: number | null;
    bodyFromCharacterId: number | null;
    bodyFromUnit: string | null;
    bodyFromCostume3dId: number | null;
};
export declare function normalizeHarukiRenderRecipe(recipe: HarukiRenderRecipe): NormalizedHarukiRenderRecipe;
export type HarukiHeadOptionalRecipe = {
    kind: "head_optional";
    roleId: string;
    headOptionalCostume3dId: number;
};
export type HarukiAnyRenderRecipe = HarukiRenderRecipe | HarukiHeadOptionalRecipe;
export declare function isHarukiHeadOptionalRecipe(recipe: HarukiAnyRenderRecipe): recipe is HarukiHeadOptionalRecipe;
export declare function normalizeHarukiHeadOptionalRecipe(recipe: HarukiHeadOptionalRecipe): HarukiHeadOptionalRecipe;
