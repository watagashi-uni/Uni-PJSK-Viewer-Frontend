import type * as THREE from "three";
import type { UnityClipBinding } from "../../original/unityAnimationClip";
import type { OfficialMaterialState } from "../official/officialMaterialState";
import type { MvPrefab } from "./prefab";
export declare function objectActivity(binding: UnityClipBinding, node: THREE.Object3D | null): {
    read: () => number;
    write: (value: number) => void;
} | null;
export declare function mvPrefabProperty(model: MvPrefab, binding: UnityClipBinding, node: THREE.Object3D | null, particleMaterials?: readonly OfficialMaterialState[]): {
    read: () => number;
    write: (value: number) => void;
} | {
    retainWhenUnanimated: boolean;
    read: () => number;
    write: (v: number) => void;
} | null;
export declare function materialProperty(binding: UnityClipBinding, candidates: readonly OfficialMaterialState[]): {
    read: () => number;
    write: (v: number) => void;
} | null;
