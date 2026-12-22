import * as THREE from "three";
import type { RuntimeNumericArray } from "../runtime/runtimeTypes";
import { UnityConstraintRuntime, type RuntimeConstraintDebug } from "./unityConstraintRuntime";
export type PrefabHeadFollowDebug = {
    active: boolean;
    sourcePath: string | null;
    targetPath: string | null;
    reason: string | null;
    setupVersion?: string;
    targetCount?: number;
    targetPaths?: string[];
    mountedHeadRootCount?: number;
    mountedHeadOriginPaths?: string[];
    assemblyCounts?: {
        inputTransforms: number;
        retainedTransforms: number;
        removedTransforms: number;
        capturedCommonRemovedTransforms: number;
        removedAtLeastCapturedCommonCount: boolean;
    };
    positionRoots?: PrefabHeadFollowNodeDebug[];
    keyNodes?: Record<string, PrefabHeadFollowNodeDebug | null>;
    assemblyDistances?: {
        bodyNeckToFaceNeck: number | null;
        bodyHeadToFaceHead: number | null;
    };
};
export type PrefabHeadFollowNodeDebug = {
    path: string;
    canonicalPath: string;
    parentPath: string | null;
    destroyed: boolean;
    localPosition: {
        x: number;
        y: number;
        z: number;
    };
    localQuaternion: {
        x: number;
        y: number;
        z: number;
        w: number;
    };
    worldPosition: {
        x: number;
        y: number;
        z: number;
    };
    worldQuaternion: {
        x: number;
        y: number;
        z: number;
        w: number;
    };
    worldForward: {
        x: number;
        y: number;
        z: number;
    };
};
export type UnityPrefabSourceGraph = {
    root: THREE.Group;
    nodeByPath: Map<string, THREE.Object3D>;
    nodeByPathId: Map<number, THREE.Object3D>;
    ambiguousPaths: Set<string>;
    meshCarrierBindings: Array<{
        source: THREE.Object3D;
        target: THREE.Object3D;
    }>;
    bodyAttach: THREE.Object3D | null;
    bodyAttachPath: string | null;
    headRoot: THREE.Object3D | null;
    headRootPath: string | null;
    headOrigin: THREE.Object3D | null;
    headOriginPath: string | null;
    bodyRootBone: THREE.Object3D | null;
    bodyRootBonePath: string | null;
    headRendererPaths: string[];
    debug: PrefabHeadFollowDebug;
};
export type NativeMeshInstallDiagnostics = {
    meshCount: number;
    boneCount: number;
    skinnedMeshCount: number;
    skinBindings: NativeMeshSkinBindingDiagnostics[];
    error: string | null;
    warnings: string[];
};
export type NativeMeshSkinBindingDiagnostics = {
    meshName: string;
    partKind: string | null;
    rendererTransformPath: string | null;
    rootBonePath: string | null;
    rootBoneResolved: boolean;
    effectiveRootBonePath: string | null;
    effectiveRootBoneResolved: boolean;
    boneCount: number;
    restTranslation: {
        x: number;
        y: number;
        z: number;
    };
    restScale: {
        x: number;
        y: number;
        z: number;
    };
    restMatrixSpread: number;
    restMatrixSpreadBonePath: string | null;
};
export declare function applyUnityCharacterModelScale(graph: UnityPrefabSourceGraph, characterModelScale: number): THREE.Object3D<THREE.Object3DEventMap>;
type RuntimeNativeMeshSource = {
    partKind?: string;
    meshPath?: string;
    meshName?: string;
    rendererPathId?: number;
    rendererTransformPathId?: number | null;
    rendererTransformPath?: string;
    rootBonePathId?: number | null;
    rootBonePath?: string | null;
    bonePathIds?: number[];
    bonePaths?: string[];
    boneInverseBindMatrices?: RuntimeNumericArray;
    submeshes?: RuntimeNativeSubmeshSource[];
    positions?: RuntimeNumericArray;
    normals?: RuntimeNumericArray;
    tangents?: RuntimeNumericArray;
    uv0?: RuntimeNumericArray;
    uv1?: RuntimeNumericArray;
    uv2?: RuntimeNumericArray;
    colors?: RuntimeNumericArray;
    skinIndices?: RuntimeNumericArray;
    skinWeights?: RuntimeNumericArray;
    morphTargets?: RuntimeNativeMorphTargetSource[];
};
type RuntimeNativeSubmeshSource = {
    slotIndex: number;
    materialKey: string;
    materialFileId?: number;
    materialPathId?: number;
    materialName?: string;
    start?: number;
    count?: number;
    indices?: RuntimeNumericArray;
};
type RuntimeNativeMorphTargetSource = {
    name?: string;
    indices?: RuntimeNumericArray;
    hasPositionDeltas?: boolean;
    positionDeltas?: RuntimeNumericArray;
    hasNormalDeltas?: boolean;
    normalDeltas?: RuntimeNumericArray;
    hasTangentDeltas?: boolean;
    tangentDeltas?: RuntimeNumericArray;
};
export declare function buildUnityPrefabSourceGraph(extension: unknown, meshCarrierRoot?: THREE.Object3D | null): UnityPrefabSourceGraph | null;
export declare function buildUnityPartPrefabSourceGraph(extension: unknown): UnityPrefabSourceGraph | null;
export declare function installUnityRuntimeNativeMeshes(graph: UnityPrefabSourceGraph, extension: unknown): NativeMeshInstallDiagnostics;
export declare function buildUnityRuntimeNativeGeometry(source: RuntimeNativeMeshSource): THREE.BufferGeometry<THREE.NormalBufferAttributes, THREE.BufferGeometryEventMap> | null;
export declare function syncUnityPrefabSourceGraph(graph: UnityPrefabSourceGraph, extension: unknown, characterModelScale: number, constraintRuntime?: {
    update(): RuntimeConstraintDebug;
} | null, applyConstraints?: boolean): RuntimeConstraintDebug | null;
export declare function createUnityPrefabConstraintRuntime(graph: UnityPrefabSourceGraph, extension: unknown, characterModelScale: number): UnityConstraintRuntime | null;
export declare function makeUnityPrefabHeadFollowDebugSnapshot(graph: UnityPrefabSourceGraph | null, extension: unknown, fallback: PrefabHeadFollowDebug): PrefabHeadFollowDebug;
export {};
