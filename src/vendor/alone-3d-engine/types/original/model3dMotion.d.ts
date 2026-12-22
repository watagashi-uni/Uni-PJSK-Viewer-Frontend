export type Model3dMotionType = "costume" | "result" | "preview";
export type MasterGameCharacter = {
    id: number;
    figure: string;
};
export type MasterGameCharacterUnit = {
    id: number;
    gameCharacterId: number;
    unit: string;
};
export type MasterGameCharacterUnit3dMotion = {
    id: number;
    gameCharacterUnitId: number;
    motionType: string;
    assetbundleName: string;
};
export type Model3dMotionMaster = {
    gameCharacters: MasterGameCharacter[];
    gameCharacterUnits: MasterGameCharacterUnit[];
    gameCharacterUnit3dMotions: MasterGameCharacterUnit3dMotion[];
};
export declare const MODEL3D_MOTION_FALLBACK_BUNDLE = "model3d/motion/result/01";
export declare function getMasterGameCharacterUnit(master: Model3dMotionMaster, gameCharacterId: number, unit: string | null): MasterGameCharacterUnit;
export declare function getRandomMasterGameCharacterUnit3DMotion(master: Model3dMotionMaster, unitId: number, motionType: string, random?: () => number): MasterGameCharacterUnit3dMotion | null;
export declare function getModel3DMotionBundleName(master: Model3dMotionMaster, character: MasterGameCharacterUnit, motionType: Model3dMotionType, existsBundleFile: (bundleName: string) => boolean, random?: () => number): string;
export type Model3dMotionEntry = {
    motionType: Model3dMotionType;
    motionRoleId: string;
    characterId: number | null;
    unit: string | null;
    figure: "ladies" | "mens" | null;
};
export declare function listModel3dMotions(master: Model3dMotionMaster, existsBundleFile: (bundleName: string) => boolean): Model3dMotionEntry[];
