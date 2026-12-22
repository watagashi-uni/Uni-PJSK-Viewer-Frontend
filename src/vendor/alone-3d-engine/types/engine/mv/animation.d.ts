import type { OriginalBundleStore } from "../../original/originalBundleStore";
import { type UnityClipData } from "../../original/unityAnimationClip";
import { AnimationLayerMixerPlayable, type UnityAnimatorTarget } from "../unityPlayableAnimator";
import { type MvObject, type MvTrack, type MvTimelineRuntime } from "./timeline";
export declare class MvAnimationClips {
    readonly store: OriginalBundleStore;
    private readonly cache;
    constructor(store: OriginalBundleStore);
    read(ref: MvObject): UnityClipData;
    reference(asset: MvTrack["clips"][number]["asset"]): MvObject | null;
}
export type MvAnimationWorker = {
    beginAnimation(layers: AnimationLayerMixerPlayable, target: UnityAnimatorTarget, key: string): void;
    finishAnimation(target: UnityAnimatorTarget): void;
};
export declare class MvAnimationLayers {
    private readonly target;
    private readonly clips;
    private readonly removeClipStart;
    private readonly worker;
    private readonly layers;
    private readonly evaluator;
    private structure;
    private begun;
    constructor(target: UnityAnimatorTarget, clips: MvAnimationClips, removeClipStart?: "rotation" | "transform" | null, worker?: MvAnimationWorker | null);
    bind(runtime: MvTimelineRuntime, track: MvTrack, substitute?: (ref: MvObject) => MvObject, enabled?: () => boolean): void;
    begin(): void;
    apply(): void;
}
