import { type OriginalBundle } from "../../original/unityBundle";
import type { PPtr, SerializedObject } from "../../original/unityFile";
import type { OriginalBundleStore } from "../../original/originalBundleStore";
export declare const MV_TIMELINES: readonly ["stage", "character", "camera", "light", "effect", "penlight"];
export type MvTimelineKind = typeof MV_TIMELINES[number] | "cutin";
export type MvFields = Record<string, unknown>;
type NamedAsset = MvFields & {
    m_Name: string;
    m_Script: PPtr;
};
export type UnityCurve = {
    m_Curve: {
        time: number;
        value: number;
        inSlope: number;
        outSlope: number;
        weightedMode?: number;
        inWeight?: number;
        outWeight?: number;
    }[];
    m_PreInfinity?: number;
    m_PostInfinity?: number;
};
type RawClip = {
    m_Asset: PPtr;
    m_DisplayName: string;
    m_Start: number;
    m_Duration: number;
    m_ClipIn: number;
    m_TimeScale: number;
    m_AnimationCurves?: PPtr;
    m_EaseInDuration: number;
    m_EaseOutDuration: number;
    m_BlendInDuration: number;
    m_BlendOutDuration: number;
    m_MixInCurve: UnityCurve;
    m_MixOutCurve: UnityCurve;
    m_PreExtrapolationMode: number;
    m_PostExtrapolationMode: number;
    m_PreExtrapolationTime: number;
    m_PostExtrapolationTime: number;
};
type RawTrack = NamedAsset & {
    m_Muted: boolean;
    m_Children: PPtr[];
    m_Clips: RawClip[];
    m_Curves?: PPtr;
    m_InfiniteClip?: PPtr;
    m_Markers?: {
        m_Objects: PPtr[];
    };
};
export type MvObject = {
    bundle: OriginalBundle;
    object: SerializedObject;
};
export type MvPlayable = MvObject & {
    type: string;
    fields: NamedAsset;
};
export type MvClip = {
    raw: RawClip;
    asset: MvPlayable | null;
    curves: MvObject | null;
};
export type MvMarker = MvPlayable & {
    time: number;
};
export type MvTrack = {
    id: bigint;
    timeline: MvTimelineKind;
    type: string;
    name: string;
    stream: string;
    binding: MvObject | null;
    parent: MvTrack | null;
    children: MvTrack[];
    muted: boolean;
    clips: MvClip[];
    markers: MvMarker[];
    infinite: MvObject | null;
    curves: MvObject | null;
    raw: RawTrack;
};
export type MvTimeline = {
    kind: MvTimelineKind;
    bundle: OriginalBundle;
    tracks: MvTrack[];
    duration: number;
};
export declare function resolveMvObject(bundle: OriginalBundle, pointer: PPtr | null | undefined, store: OriginalBundleStore): MvObject | null;
export declare function loadMvTimelines(store: OriginalBundleStore, id: string, kinds?: readonly MvTimelineKind[]): Promise<MvTimeline[]>;
export declare function mvUnselectedGenderTrack(track: MvTrack, castKeys: readonly string[]): boolean;
export declare function readMvTimeline(store: OriginalBundleStore, bundle: OriginalBundle, kind: MvTimelineKind): MvTimeline;
export declare function evaluateUnityCurve(curve: UnityCurve | undefined, time: number, fallback: number): number;
export declare function mvBlendFactor(sample: MvClipSample, blend: MvFields): number;
export declare function mvBlendChannels<T extends object>(sample: MvClipSample, blend: unknown, fallback: T): T;
export declare function mvBlendFloat(sample: MvClipSample, blend: unknown, fallback: number): number;
export type MvClipSample = {
    clip: MvClip;
    time: number;
    weight: number;
};
export type MvTrackFrame = {
    time: number;
    seek: boolean;
    clips: readonly MvClipSample[];
    markers: readonly MvMarker[];
};
export declare function sampleMvClip(clip: MvClip, time: number): MvClipSample | null;
export declare class MvTimelineRuntime {
    private readonly allTracks;
    private end;
    private readonly setupOutputs;
    private readonly outputs;
    private readonly ignored;
    private readonly notes;
    private previous;
    constructor(timelines: readonly MvTimeline[]);
    get tracks(): readonly MvTrack[];
    get duration(): number;
    add(timelines: readonly MvTimeline[]): void;
    bind(track: MvTrack, output: (frame: MvTrackFrame) => void, setup?: boolean): void;
    ignore(track: MvTrack, reason: string): void;
    note(track: MvTrack, reason: string): void;
    get partialTracks(): {
        timeline: MvTimelineKind;
        type: string;
        name: string;
        reason: string;
    }[];
    get unboundTracks(): {
        timeline: MvTimelineKind;
        type: string;
        name: string;
        reason: string;
    }[];
    evaluate(time: number, seek?: boolean): void;
}
export {};
