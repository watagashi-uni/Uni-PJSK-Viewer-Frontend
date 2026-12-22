export type RuntimeNumericArray = number[] | Float32Array | Uint16Array | Uint32Array;
export type RuntimeSkinColors = {
    default: string;
    shadow1: string;
    shadow2: string;
};
export type RawMaterialTextureProperty = {
    name: string;
    textureName?: string | null;
    textureFileId: number;
    texturePathId: number;
    textureKey?: string | null;
    scaleX: number;
    scaleY: number;
    offsetX: number;
    offsetY: number;
    colorSpace: number;
    uri?: string | null;
    sourceWidth: number;
    sourceHeight: number;
    sourceMipCount: number;
    sourceFormat: number;
    filterMode: number;
    anisoLevel: number;
    mipBias: number;
    wrapU: number;
    wrapV: number;
    wrapW: number;
};
export type RawMaterialColorProperty = {
    name: string;
    r: number;
    g: number;
    b: number;
    a: number;
};
export type RawMaterialScalarProperty = {
    name: string;
    value: number;
};
export type RawMaterialProperties = {
    shaderName?: string | null;
    shaderFileId: number;
    shaderPathId: number;
    shaderKey?: string | null;
    textureProperties: RawMaterialTextureProperty[];
    colorProperties: RawMaterialColorProperty[];
    floatProperties: RawMaterialScalarProperty[];
    intProperties: RawMaterialScalarProperty[];
    validKeywords: string[];
    invalidKeywords: string[];
    lightmapFlags: number;
    enableInstancingVariants: boolean;
    doubleSidedGi: boolean;
    customRenderQueue: number;
    stringTags: Record<string, string>;
    disabledShaderPasses: string[];
};
export type RuntimeMaterialSlot = {
    part: string;
    meshName: string;
    slotIndex: number;
    materialKey: string;
    materialFileId: number;
    materialPathId: number;
    materialName: string;
    materialKind: string;
    isAccessory: boolean;
    rawMaterial: RawMaterialProperties;
};
export type RuntimeExtension = {
    characterControllers: Record<string, unknown>;
    nativeMeshes: Record<string, unknown>;
    pjskSpringBone: {
        raw: unknown;
        runtimeUnitySetup: unknown;
    };
};
export type RuntimeCombinedCharacterAsset = {
    id: string;
    displayName: string;
    characterId: number;
    characterHeightMeters: number;
    skinColors?: RuntimeSkinColors;
    materialSlots: RuntimeMaterialSlot[];
    runtimeExtension: RuntimeExtension;
};
