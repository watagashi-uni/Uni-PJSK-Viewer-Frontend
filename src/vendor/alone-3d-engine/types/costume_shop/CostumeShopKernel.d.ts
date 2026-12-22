import { type HarukiBaseCharacterRuntime, type HarukiCanvasBackground, type HarukiBaseRuntimeEngine } from "../base/browserCharacterRuntime";
import { type PreviewLightState } from "../data/costumeShopLights";
import type { HarukiCostumeShopContent } from "../original/originalContent";
import { type HarukiPartDisplay } from "./headOptionalDisplay";
export type CostumeShopKernelOptions = {
    canvas: HTMLCanvasElement;
    content: HarukiCostumeShopContent;
    initialLight?: PreviewLightState;
    ktx2TranscoderPath?: string;
    background?: HarukiCanvasBackground;
};
export type CostumeShopKernel = HarukiBaseCharacterRuntime & {
    /**
     * "head_optional": only the recipe's head accessory (headOptionalCostume3dId), taken off the character and placed
     * in the space on its own, framed by the camera; "all" (the default): the whole character. Kept across loads; set
     * it before load() so the full character is never shown.
     */
    setPartDisplay(display: HarukiPartDisplay): void;
};
export type CostumeShopRuntimeEngine = HarukiBaseRuntimeEngine & {
    setPartDisplay?(display: HarukiPartDisplay): void;
};
export declare function createCostumeShopKernel(options: CostumeShopKernelOptions): CostumeShopKernel;
export declare function createCostumeShopKernelRuntime(engine: CostumeShopRuntimeEngine, content: HarukiCostumeShopContent): CostumeShopKernel;
export declare const createHaruki3DKernel: typeof createCostumeShopKernel;
export declare const createHaruki3DKernelRuntime: typeof createCostumeShopKernelRuntime;
export type Haruki3DKernel = CostumeShopKernel;
export type Haruki3DKernelOptions = CostumeShopKernelOptions;
