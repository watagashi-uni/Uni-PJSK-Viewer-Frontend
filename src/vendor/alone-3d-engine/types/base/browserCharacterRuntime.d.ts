import { type HarukiAnyRenderRecipe } from "../kernel/renderRecipe";
import type { HarukiCostumeShopContent } from "../original/originalContent";
export type HarukiCanvasBackground = "transparent" | "archive";
export type HarukiBaseCharacterRuntime = {
    prepare(recipe: HarukiAnyRenderRecipe): Promise<void>;
    load(recipe: HarukiAnyRenderRecipe): Promise<void>;
    play(): void;
    pause(): void;
    resize(width: number, height: number): void;
    setCharacterYawDegrees(degrees: number): void;
    setViewYawDegrees(degrees: number): void;
    setViewZoom(zoom: number): HarukiViewFraming;
    setViewHeightOffset(metres: number): HarukiViewFraming;
    setBackground(background: HarukiCanvasBackground): Promise<void>;
    captureImage(options?: {
        height?: number;
    }): Promise<Blob>;
    destroy(): Promise<void>;
};
export type HarukiViewFraming = {
    zoom: number;
    heightOffset: number;
};
export type HarukiBaseRuntimeEngine = {
    destroy(): void;
    loadRenderRecipe(recipe: HarukiAnyRenderRecipe & {
        content: HarukiCostumeShopContent;
    }): Promise<unknown>;
    renderFrame(): void;
    setCharacterYawDegrees(degrees: number): void;
    setViewYawDegrees(degrees: number): void;
    setViewZoom?(zoom: number): HarukiViewFraming | void;
    setViewHeightOffset?(metres: number): HarukiViewFraming | void;
    captureImage?(options?: {
        height?: number;
    }): Promise<Blob>;
    setViewportSize(width: number, height: number): void;
    stepRuntimeFrame(deltaSeconds: number, options: {
        advanceAnimation: boolean;
        elapsedTime?: number;
    }): void;
    waitForPostProcessorReady?(): Promise<void>;
    setBackgroundMode?(background: HarukiCanvasBackground, content: HarukiCostumeShopContent): Promise<void>;
};
/**
 * Shared browser lifecycle around a character engine. Presentation modules own
 * the concrete engine and its camera, lighting, and scene policy.
 */
export declare function createHarukiBaseCharacterRuntime(engine: HarukiBaseRuntimeEngine, content: HarukiCostumeShopContent): HarukiBaseCharacterRuntime;
