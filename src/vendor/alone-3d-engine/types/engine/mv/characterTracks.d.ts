export { objectActivity } from "./prefabAnimation";
import * as THREE from "three";
import type { OfficialCharacter } from "../official/installOfficialCharacter";
import type { SpringTimelineControl } from "../unityPrefabSpringRuntimeAdapter";
import { MvAnimationClips, type MvAnimationWorker } from "./animation";
import type { MvCharacterRouting } from "./characterRouting";
import { type MvWaterEyePresets } from "./waterEye";
import { type MvClipSample, type MvObject, type MvTimelineRuntime, type MvTrack } from "./timeline";
export type MvCharacterTrackTarget = {
    key: string;
    slot: number;
    formation: number;
    routing: MvCharacterRouting;
    root: THREE.Object3D;
    animator: THREE.Object3D;
    renderedMeshes: (node: THREE.Object3D) => THREE.Mesh[];
    official: OfficialCharacter;
    height: number;
    heelOffset: number;
    initialVisible?: boolean;
    useSpringBoneController?: boolean;
    setHeight: (height: number, override: boolean) => void;
    springManager: (node: THREE.Object3D) => {
        index: number;
        enabled: boolean;
    } | null;
    setSpringControl: (control: SpringTimelineControl | null) => void;
    substituteClip?: (reference: MvObject) => MvObject;
    animationWorker?: MvAnimationWorker | null;
};
export type MvCharacterCueState = {
    active: boolean;
    reflectionOff: boolean;
    shadow: {
        clips: readonly MvClipSample[];
        adjustAlpha: boolean;
    } | null;
    visibleInSubCamera: boolean;
    visibleInMainCamera: boolean;
    directionalShadowEnabled: [boolean, boolean];
    crossShadowEnabled: [boolean, boolean];
};
export declare function bindMvCharacter(runtime: MvTimelineRuntime, clips: MvAnimationClips, target: MvCharacterTrackTarget, presets: MvWaterEyePresets): {
    state: MvCharacterCueState;
    shadowRoot: THREE.Group<THREE.Object3DEventMap>;
    feet: {
        toe: THREE.Object3D<THREE.Object3DEventMap>;
        side: number;
        slot: THREE.Group<THREE.Object3DEventMap>;
        crossAnchor: THREE.Object3D<THREE.Object3DEventMap>;
        directionalAnchor: THREE.Object3D<THREE.Object3DEventMap>;
    }[];
    transitionShadows: () => void;
    applyControls: (windOnly?: boolean) => void;
    setModelState(next: "normal" | "suppressing" | "disabled"): void;
    bindStageSpringTracks(tracks: readonly MvTrack[]): void;
    readonly suppressing: boolean;
    readonly shadowHeight: number;
    begin(): void;
    apply(): void;
    reset(): void;
};
