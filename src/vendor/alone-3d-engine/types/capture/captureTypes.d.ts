import type { HarukiEngineSnapshots, PjskCameraPresetName, PjskCameraProfile } from "../engine/Haruki3DEngine";
import type { SpringRuntimeMode } from "../config/viewerConfig";
import type { CustomPartSelection } from "../parts/runtimePartComposer";
import type { RuntimeCombinedCharacterAsset } from "../runtime/runtimeTypes";
export type HarukiPrepareCaptureFrameRequest = {
    phase?: number;
    clip?: "motion" | "motion_loop";
    warmupMs?: number;
    warmupFrames?: number;
    warmupMode?: "animation" | "runtime";
    springRuntimeMode?: SpringRuntimeMode;
    background?: "transparent" | "archive";
    cameraPreset?: PjskCameraPresetName;
    cameraProfile?: PjskCameraProfile;
    characterYawMode?: "0" | "45" | "-45" | "90" | "-90" | "180" | "face-camera";
    traceUtjBones?: string[];
    traceUtjMaxEvents?: number;
    springDebugBones?: string[];
    springDebugAllOffsets?: boolean;
};
export type HarukiCaptureRolePartsRequest = HarukiPrepareCaptureFrameRequest & {
    runtimeBaseUrl?: string;
    region?: string | null;
    roleId: string;
    bodyCostume3dId: number;
    headCostume3dId: number;
    headPackagePath?: string | null;
    hairCostume3dId: number;
    headOptionalCostume3dId?: number | null;
    motionRoleId?: string | null;
    motionType?: "costume" | "result" | "preview" | null;
    imageId?: string;
    includeDebugSnapshots?: boolean;
};
export type HarukiCaptureRolePartsResult = {
    selection: CustomPartSelection;
    combinedCharacter: RuntimeCombinedCharacterAsset;
    snapshots: HarukiEngineSnapshots | null;
};
