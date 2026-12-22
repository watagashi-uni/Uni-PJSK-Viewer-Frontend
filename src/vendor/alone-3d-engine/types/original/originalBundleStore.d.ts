import type { HarukiOriginalAssetBundleElement } from "../mv/HarukiMvBridge";
import { OriginalBundle } from "./unityBundle";
export type OriginalCatalog = {
    version: string;
    bundles: Map<string, HarukiOriginalAssetBundleElement>;
};
export type OriginalBundleHost = {
    onBundleIndex?: (index: import("../engine/official/unityDrawSort").BundleIndex) => void;
    catalog(): Promise<Uint8Array>;
    bundle(element: HarukiOriginalAssetBundleElement, version: string): Promise<Uint8Array>;
};
export declare function decodeOriginalBundleBytes(bytes: Uint8Array, name: string): Uint8Array;
export declare function readOriginalCatalog(bytes: Uint8Array): OriginalCatalog;
export declare class OriginalBundleStore {
    private readonly host;
    private readonly cacheBytes;
    private readonly read;
    private catalogPromise;
    private readonly open;
    private readonly sizes;
    private readonly byCabName;
    private total;
    constructor(host: OriginalBundleHost, cacheBytes?: number, read?: (name: string, bytes: Uint8Array) => OriginalBundle);
    catalog(): Promise<OriginalCatalog>;
    has(name: string): Promise<boolean>;
    byCab(cab: string): OriginalBundle | null;
    load(name: string): Promise<OriginalBundle>;
    private loadOne;
    private evict;
}
