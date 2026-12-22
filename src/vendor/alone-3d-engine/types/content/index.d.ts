/** A resource of the game's own bundles, or one of our converted formats (tools/converter). */
export type HarukiContentReference = {
    kind: "original";
    bundle: string;
    asset: string;
} | {
    kind: "external";
    format: string;
    uri: string;
};
/** Formats the player decodes (an unknown format is an error, never a fallback). */
export declare const HARUKI_CONTENT_FORMATS: {
    readonly criAcb: "cri-acb/1";
    readonly unityAudioClip: "unity-audioclip/1";
    readonly audioFile: "audio-file/1";
    readonly boneCurves: "haruki-pjsk-bone-curves/1";
    readonly boneCurvesV2: "haruki-pjsk-bone-curves/2";
    readonly externalStage: "haruki-external-stage/1";
};
/** One file of an external resource the player asks for: `path` is relative to the reference's `uri`. */
export type HarukiContentRequest = {
    format: string;
    uri: string;
    path: string;
};
export declare function validateContentReference(reference: HarukiContentReference, label: string): HarukiContentReference;
/** Default provider: the reference uri is a URL base and each file a path under it. */
export declare function contentFileUrl(request: HarukiContentRequest, base?: string | URL): string;
