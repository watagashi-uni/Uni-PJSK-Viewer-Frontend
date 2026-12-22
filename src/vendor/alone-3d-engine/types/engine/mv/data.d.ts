import type { MasterGameCharacter, MasterGameCharacterUnit, CostumeMaster } from "../../original/costumeIndex";
import type { OriginalBundleStore } from "../../original/originalBundleStore";
import type { OriginalBundle } from "../../original/unityBundle";
import type { CustomPartSelection } from "../../parts/runtimePartComposer";
export type MvItemInfo = {
    id: number;
    useNonDefaultShader: boolean;
};
export declare const musicItemBundleName: (id: number) => string;
export declare const stageBundleName: (family: string, id: number) => string;
export type MvCharacterInfo = {
    id: number;
    headOptional: string;
    face: string;
    body: string;
    colorVariation: string;
    headOptionalColorVariation: string;
    prefabType: number;
    isHeelOffset: boolean;
    defaultHeelOffset: number;
    motionInfo?: {
        motionType: number;
        uniqueCharacterIds: ArrayLike<number>;
    };
    musicItemInfos: MvItemInfo[];
    useHairShadow: boolean;
    disinheritCharacterInfo: boolean;
    isLoadInActive: boolean;
    isUseSpringBoneController?: boolean;
    isInsertCharacter: boolean;
};
export type MvStageInfo = {
    id: number;
    overrideTexture: boolean;
    penlightInfo: {
        id: number;
    };
    stageDecorationInfos: {
        id: number;
    }[];
    enableLensFlare: boolean;
    enableWaterCaustics: boolean;
    enableHeightFog: boolean;
    enablePlanarReflection: boolean;
    enablePlanarReflectionSorting: boolean;
    enableEffectDistortion: boolean;
    inheritStage: boolean;
    skipBaseStageLoad: boolean;
};
export type MvData = {
    id: number;
    name: string;
    characterInfos: MvCharacterInfo[];
    stageInfo: MvStageInfo;
    cameraInfo: {
        hasCameraDecoration: boolean;
        useSubCamera: boolean;
        propCameraFovType: number;
        propCameraFixedFov: number;
        subCameraResolution?: number;
        subCameraCustomWidth?: number;
        subCameraCustomHeight?: number;
        isRenderManyCharacter?: boolean;
    };
    postEffectInfo: {
        enableMeshFlarePara: boolean;
        SaturationBlurType?: number;
    };
    cutinInfo: {
        ChildIds: ArrayLike<number>;
        ParentId: number;
    };
};
export type MvVocal = {
    id: number;
    musicId: number;
    musicVocalType: string;
    seq: number;
    assetbundleName: string;
    characters: {
        characterId: number;
        characterType: string;
        seq: number;
    }[];
};
export type MvDanceMember = {
    musicId: number;
    defaultMusicType: string;
    gameCharacterUnitId: number;
    dancePriority: number;
    seq: number;
};
export type MvMusic = {
    id: number;
    title: string;
    fillerSec?: number;
};
export declare const MV_WATER_CAUSTICS_BUNDLE = "live_pv/model/water_caustics";
export type MvCastSlot = {
    index: number;
    trackIndex: number;
    key: string;
    male: boolean;
    unit: MasterGameCharacterUnit;
    character: MasterGameCharacter;
    info: MvCharacterInfo;
};
export declare function readMvData(bundle: OriginalBundle): MvData;
export declare function loadMvData(store: OriginalBundleStore, id: string): Promise<MvData>;
export declare function pickMvVocal(vocals: readonly MvVocal[], dancers: readonly MvDanceMember[], requested: string | null): MvVocal;
export declare function resolveMvCast(data: MvData, master: CostumeMaster): MvCastSlot[];
export declare function resolveMvCostume(slot: MvCastSlot, master: CostumeMaster): CustomPartSelection;
