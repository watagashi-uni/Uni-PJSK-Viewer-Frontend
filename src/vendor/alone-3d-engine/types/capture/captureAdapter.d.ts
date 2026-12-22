import type { Haruki3DEngine } from "../engine/Haruki3DEngine";
import type { HarukiCaptureRolePartsRequest, HarukiCaptureRolePartsResult, HarukiPrepareCaptureFrameRequest } from "./captureTypes";
export declare class HarukiCaptureAdapter {
    private readonly engine;
    private queue;
    private readonly contents;
    constructor(engine: Haruki3DEngine);
    captureRoleParts(request: HarukiCaptureRolePartsRequest): Promise<HarukiCaptureRolePartsResult>;
    private captureRolePartsInternal;
    private contentOf;
    prepareCaptureFrame(request?: HarukiPrepareCaptureFrameRequest): Promise<void>;
}
