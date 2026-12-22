import * as THREE from "three";
import { type OriginalBundle } from "./unityBundle";
type AstcDecoder = {
    decode16(data: Uint8Array, width: number, height: number, block: number): Uint16Array;
};
export declare function loadAstcDecoder(wasmBytes?: ArrayBuffer | Uint8Array): Promise<AstcDecoder>;
export type OriginalTexturePayload = {
    name: string;
    width: number;
    height: number;
    format: number;
    data: Uint8Array;
    mipCount?: number;
};
export declare function extractTexturePayload(bundle: OriginalBundle, pathId: bigint): OriginalTexturePayload;
export type OriginalTextureCapabilities = {
    nativeAstc: boolean;
};
export declare function astcUnorm16ToHalf(c: number): number;
export declare function createOriginalTexture(payload: OriginalTexturePayload, caps: OriginalTextureCapabilities): Promise<THREE.Texture>;
export declare function decodeTexturePayloadRgba8(payload: OriginalTexturePayload): Promise<Uint8Array>;
export declare class OriginalTextureSource {
    private readonly caps;
    private readonly payloads;
    private readonly textures;
    constructor(caps: OriginalTextureCapabilities);
    register(payloads: Record<string, OriginalTexturePayload>): void;
    has(uri: string): boolean;
    payload(uri: string): OriginalTexturePayload | null;
    define(uri: string, texture: () => Promise<THREE.Texture>): void;
    loadAsync(uri: string): Promise<THREE.Texture>;
    dispose(): void;
}
export declare function originalTextureSource(caps?: OriginalTextureCapabilities): OriginalTextureSource;
export declare function originalTextureCapabilities(renderer: THREE.WebGLRenderer): OriginalTextureCapabilities;
export {};
