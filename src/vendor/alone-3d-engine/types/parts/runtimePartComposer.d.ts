import type { RuntimeCombinedCharacterAsset, RuntimeMaterialSlot, RuntimeSkinColors } from "../runtime/runtimeTypes";
export type RuntimePartType = "body" | "head" | "hair" | "head_optional";
export type PartRegistryEntry = {
    costume3dId: number;
    partType: RuntimePartType | string;
    characterId: number;
    unit?: string | null;
    name?: string | null;
    colorId?: number | null;
    colorName?: string | null;
    costume3dGroupId?: number | null;
    thumbnailAssetbundleName?: string | null;
    modelAssetbundleName?: string | null;
    headCostume3dAssetbundleType?: string | null;
    bundlePath?: string | null;
    colorVariationBundlePath?: string | null;
    prefabName?: string;
    packagePath: string;
    status?: string;
    warnings?: string[] | null;
    headTypeVariants?: Partial<Record<string, {
        bundlePath: string;
        packagePath: string;
    }>> | null;
};
export type RuntimeRole = {
    roleId: number;
    characterId: number;
    unit: string | null;
    characterHeightMeters: number;
    bodyCostume3dId: number;
    headCostume3dId: number;
    hairCostume3dId: number;
    skinColors: RuntimeSkinColors;
};
export type HeadHairCompatibility = {
    version?: string;
    allowed?: Array<{
        unit?: string | null;
        headCostume3dId: number;
        hairCostume3dId: number;
        headCompositionKind?: string | null;
        mainHeadCostume3dId?: number | null;
        mainHairCostume3dId?: number | null;
        activeContributors?: string[] | null;
    }>;
    denied?: Array<{
        unit?: string | null;
        headCostume3dId: number;
        hairCostume3dId: number;
    }>;
    rules?: Array<{
        unit?: string | null;
        headCostume3dId: number;
        hairCostume3dId: number;
        state?: string | null;
        headCompositionKind?: string | null;
        mainHeadCostume3dId?: number | null;
        mainHairCostume3dId?: number | null;
        activeContributors?: string[] | null;
    }>;
};
export type PartRuntimePackage = {
    version: string;
    packagePath?: string;
    part: {
        costume3dId: number;
        partType: RuntimePartType | string;
        characterId: number;
        unit?: string | null;
        name?: string | null;
        modelAssetbundleName?: string | null;
        headCostume3dAssetbundleType?: string | null;
    };
    source?: {
        bundlePath?: string | null;
        colorVariationBundlePath?: string | null;
    };
    mount?: Record<string, unknown>;
    nativeMeshes?: Record<string, unknown>;
    materialSlots?: RuntimeMaterialSlot[];
    characterControllers?: Record<string, unknown>;
    springBone?: Record<string, unknown>;
    warnings?: string[];
};
export type PartPackageSet = {
    registry: PartRegistryEntry[];
    role: RuntimeRole | null;
    masterVersion?: string;
    compatibility: HeadHairCompatibility | null;
    packages: Map<string, PartRuntimePackage>;
    contentId: number;
};
export type CustomPartSelection = {
    characterId: number;
    unit: string | null;
    bodyCostume3dId: number;
    headCostume3dId: number;
    headPackagePath?: string | null;
    hairCostume3dId: number;
    headOptionalCostume3dId?: number | null;
};
export type ComposePartAssetInput = {
    partSet: PartPackageSet;
    selection: CustomPartSelection;
    activeRoleId: string | null;
};
export declare function normalizeRuntimePartType(value: string): RuntimePartType;
export declare function runtimePartSlot(part: {
    partType: RuntimePartType | string;
    headCostume3dAssetbundleType?: string | null;
}): RuntimePartType;
export declare function tryRuntimePartSlot(part: {
    partType: RuntimePartType | string;
    headCostume3dAssetbundleType?: string | null;
}): RuntimePartType | null;
export declare function runtimeRoleId(characterId: number, unit: string | null | undefined): string;
export declare function listSelectableParts(partSet: PartPackageSet, characterId: number, partType: RuntimePartType, options?: {
    unit?: string | null;
}): PartRegistryEntry[];
export declare function composeRuntimeCombinedCharacterAsset(input: ComposePartAssetInput): RuntimeCombinedCharacterAsset;
export declare function resolveHairRegistryEntry(partSet: PartPackageSet, selection: CustomPartSelection): PartRegistryEntry;
export declare function resolveHeadRegistryEntry(partSet: PartPackageSet, selection: CustomPartSelection): PartRegistryEntry;
export declare function resolveOptionalHeadRegistryEntry(partSet: PartPackageSet, selection: CustomPartSelection): PartRegistryEntry | null;
export declare function getDeniedHeadHairCompatibilityKeys(compatibility: HeadHairCompatibility | null): ReadonlySet<string>;
export declare function headHairCompatibilityKey(unit: string | null | undefined, headCostume3dId: number, hairCostume3dId: number): string;
export declare function officialColliderFlagPrefixes(flag: number): string[];
export declare function composeHeadOptionalOnlyAsset(input: {
    runtime: PartRuntimePackage;
    role: RuntimeRole;
}): RuntimeCombinedCharacterAsset;
