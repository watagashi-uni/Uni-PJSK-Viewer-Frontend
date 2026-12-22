import * as THREE from "three";
import { type UnityClipData, type UnityClipBinding } from "../original/unityAnimationClip";
export declare const enum PlayableAnimatorLoopType {
    FollowAnimationClip = 0,
    Loop = 1,
    Clamp = 2
}
export declare const enum InputPlayableUseType {
    BuildUp = 0,
    Recycle = 1
}
declare const enum PlayState {
    Paused = 0,
    Playing = 1
}
export declare class AnimationClipPlayable {
    readonly clip: UnityClipData;
    readonly loop: boolean;
    readonly removeStart: "rotation" | "transform" | null;
    time: number;
    speed: number;
    playState: PlayState;
    readonly length: number;
    readonly inverseRootStart: THREE.Quaternion | null;
    private rootTranslation;
    private rootRotation;
    get positionOffset(): THREE.Vector3 | null;
    get rotationOffset(): THREE.Quaternion | null;
    readonly rootStartPosition: THREE.Vector3 | null;
    constructor(clip: UnityClipData, loop?: boolean, removeStart?: "rotation" | "transform" | null);
    setRootOffset(position: unknown, euler: unknown): void;
    getTime(): number;
    setTime(time: number): void;
    timeSet: boolean;
    getSpeed(): number;
    setSpeed(speed: number): void;
    getPlayState(): PlayState;
    play(): void;
    pause(): void;
    clipTime(): number;
}
export declare class AnimationMixerPlayable {
    readonly normalizeWeights: boolean;
    readonly inputs: (AnimationClipPlayable | null)[];
    readonly weights: number[];
    constructor(inputCount: number, normalizeWeights: boolean);
    getInputCount(): number;
    getInput(index: number): AnimationClipPlayable | null;
    addInput(playable: AnimationClipPlayable, weight: number): number;
    connectInput(index: number, playable: AnimationClipPlayable): void;
    disconnectInput(index: number): void;
    getInputWeight(index: number): number;
    setInputWeight(index: number, weight: number): void;
}
export declare class AnimationLayerMixerPlayable {
    readonly inputs: AnimationMixerPlayable[];
    readonly weights: number[];
    addInput(mixer: AnimationMixerPlayable, weight: number): void;
    getInputCount(): number;
    getInputWeight(index: number): number;
    setInputWeight(index: number, weight: number): void;
}
export declare const enum PropertyKind {
    Position = 0,
    Rotation = 1,
    Scale = 2,
    BlendShape = 3,
    Scalar = 4
}
export type AnimatorScalarProperty = {
    read: () => number;
    write: (value: number) => void;
    retainWhenUnanimated?: boolean;
};
export type BoundProperty = {
    kind: PropertyKind;
    node: THREE.Object3D;
    morphs: {
        mesh: THREE.Mesh;
        index: number;
    }[];
    defaults: Float64Array;
    offset: number;
    size: number;
    scalar?: AnimatorScalarProperty;
};
export declare function propertyKey(path: number, typeID: number, attribute: number, script?: string): string;
export declare class UnityAnimatorTarget {
    readonly root: THREE.Object3D;
    private readonly renderedMeshes;
    private readonly scalarProperty?;
    private readonly retainUnkeyedTransforms;
    private readonly nodeByPathCrc;
    private readonly properties;
    private readonly ordered;
    private bufferSize;
    constructor(root: THREE.Object3D, renderedMeshes: (node: THREE.Object3D) => THREE.Mesh[], scalarProperty?: ((binding: UnityClipBinding, node: THREE.Object3D | null) => AnimatorScalarProperty | null) | undefined, retainUnkeyedTransforms?: boolean);
    bindClip(clip: UnityClipData): void;
    get size(): number;
    propertyFor(path: number, typeID: number, attribute: number, script?: string): BoundProperty | null;
    propertyKeys(): [string, BoundProperty][];
    writeDefaults(out: Float64Array): void;
    defaultOf(p: BoundProperty, out: Float64Array, at: number): void;
    apply(values: Float64Array, animated?: Uint8Array): void;
    get boundProperties(): readonly BoundProperty[];
}
export interface AnimatorEvaluationTarget {
    readonly root: unknown;
    readonly size: number;
    readonly boundProperties: readonly BoundProperty[];
    writeDefaults(out: Float64Array): void;
    propertyFor(path: number, typeID: number, attribute: number, script?: string): BoundProperty | null;
}
export declare class UnityAnimatorEvaluator {
    readonly target: AnimatorEvaluationTarget;
    private readonly plans;
    private readonly samples;
    private result;
    private layerValue;
    private layerMask;
    private animatedMark;
    private resultMask;
    private masked;
    private readonly quaternion;
    private readonly offsetRotation;
    private readonly offsetPosition;
    constructor(target: AnimatorEvaluationTarget);
    get values(): Float64Array<ArrayBuffer>;
    get animated(): Uint8Array<ArrayBuffer>;
    private plan;
    private sample;
    evaluate(layers: readonly AnimationLayerMixerPlayable[]): void;
    compute(layers: readonly AnimationLayerMixerPlayable[]): void;
}
export declare class PlayableGraph {
    readonly outputs: AnimationLayerMixerPlayable[];
    private evaluator;
    private boundClips;
    playing: boolean;
    createOutput(source: AnimationLayerMixerPlayable): void;
    bind(target: UnityAnimatorTarget): void;
    get target(): AnimatorEvaluationTarget | null;
    private connectedClips;
    update(deltaTime: number): void;
}
export declare class PlayableBlender {
    readonly mixer: AnimationMixerPlayable;
    private currentIndex;
    private currentAnimationName;
    private prevIndex;
    private prevAnimationName;
    private blendTargetTime;
    private blendTime;
    private blendFadeOutTargetTime;
    private blendFadeOutTime;
    private blendForwardIndex;
    private blendForwardStartWeight;
    private readonly blendBackIndexs;
    private readonly blendBackStartWeight;
    private blendBackIndexCount;
    private blendWeight;
    private currentStatus;
    private nextUseInputIndex;
    private blendTimeScale;
    private animationLoopCount;
    private currentAnimationClipPlayable;
    speed: number;
    loopType: PlayableAnimatorLoopType;
    onAnimationFinished: ((name: string, loopCount: number) => void) | null;
    constructor(mixer: AnimationMixerPlayable, multiBlendingMax?: number);
    private setCurrentIndex;
    get currentAnimationClip(): UnityClipData | null;
    get curentAnimationName(): string;
    get previousAnimationName(): string | null;
    get currentTime(): number;
    set currentTime(time: number);
    get currentNormalizeTime(): number;
    set currentNormalizeTime(time: number);
    update(deltaTime: number): void;
    private timeUpdateDeltaTime;
    setBlendTimeScale(timeScale: number): void;
    private updateCommonProcess;
    private updateBlending;
    private updateOffBlending;
    private fitForwardTarget;
    private fitBackTarget;
    startOffBlend(blendTime: number): void;
    setSpeed(speed: number): void;
    startBlend(targetIndex: number, blendTime: number, blendFadeOutTime: number, animationName: string, loopType: PlayableAnimatorLoopType, startTime: number): void;
    startBlendRecycle(animation: AnimationClipPlayable, blendTime: number, blendFadeOutTime: number, animationName: string, loopType: PlayableAnimatorLoopType, startTime: number): void;
}
export declare class PlayableAnimator {
    readonly graph: PlayableGraph;
    private blenders;
    private layer;
    private readonly animationDictonary;
    private inputPlayableUseType;
    initialize(useLayerSize: number, inputPlayableUseType?: InputPlayableUseType, recycleSlot?: number): void;
    registerAnimationClip(layerIndex: number, clip: UnityClipData, animationName?: string, isAddMixer?: boolean): void;
    registerAnimationFinishCallBack(layerIndex: number, callback: (name: string, loopCount: number) => void): void;
    getAnimationTime(layerIndex: number): number;
    setAnimationTime(layerIndex: number, time: number): void;
    getAnimationNormalizeTime(layerIndex: number): number;
    setAnimationNormalizeTime(layerIndex: number, time: number): void;
    getCurrentAnimationName(layerIndex: number): string;
    getCurrentAnimationClip(layerIndex: number): UnityClipData | null;
    finalizeSetup(target: UnityAnimatorTarget, reSetup?: boolean): void;
    setLayerWeight(layerIndex: number, weight: number): void;
    getLayerWeight(layerIndex: number): number;
    changeAnimation(layerIndex: number, animationName: string, blendTime: number, loopType?: PlayableAnimatorLoopType, startTime?: number, isSameAnimationRewind?: boolean): PlayableBlender | null;
    changeAnimationOff(layerIndex: number, blendTime: number): PlayableBlender | null;
    existsAnimation(animationName: string): boolean;
    setSpeed(layerIndex: number, speed: number): void;
    update(deltaTime: number): void;
    blender(layerIndex: number): PlayableBlender;
}
export {};
