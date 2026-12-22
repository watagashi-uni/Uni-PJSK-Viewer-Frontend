import type { Camera, Object3D, Vector3 } from "three";
import type { RenderItem } from "three/src/renderers/webgl/WebGLRenderLists.js";
import type { MvData } from "../mv/data";
import type { OriginalBundleStore } from "../../original/originalBundleStore";
import type { OriginalBundle } from "../../original/unityBundle";
import type { OfficialMaterialState } from "./officialMaterialState";
export declare class UnityIds {
    runtime: number;
    serialized: number;
    readonly shaders: Map<string, ShaderInfo & {
        file: string;
    }>;
    private files;
    private range?;
    constructor(runtime?: number, serialized?: number);
    create(count?: number): number;
    skipSerialized(count: number): void;
    private advance;
    reserve(file: string, max: bigint): void;
    resolve(file: string | null, path: bigint): number;
    unload(file: string): void;
    open(bundle: BundleIndex): void;
}
type ShaderInfo = {
    name: string;
    path: bigint;
    space?: string[];
};
export type BundleIndex = {
    shaders: ShaderInfo[];
    name: string;
    file: string;
    path: bigint;
    refs: [string | null, bigint][];
};
export declare function indexBundle(bundle: OriginalBundle): BundleIndex;
export declare class UnityLoad {
    private readonly catalog;
    private pending;
    private committed;
    constructor(catalog: Record<string, {
        dependencies?: string[];
    }>);
    add: (index: BundleIndex) => void;
    commit(store: OriginalBundleStore, data: MvData): Promise<void>;
}
type Identity = number | [file: string, path: bigint];
export declare function keywordHash(space: readonly string[], enabled: ReadonlySet<string>): number;
export declare function stateWord(shader: number, material: number, hash: number, srp: boolean, sheet?: number, instancing?: boolean): number;
export type UnitySorting = {
    m_AABB?: {
        m_Center: {
            x: number;
            y: number;
            z: number;
        };
    };
    m_UpdateWhenOffscreen?: boolean;
    m_SortingLayer?: number;
    m_SortingLayerID?: number;
    m_SortingOrder?: number;
    m_SortingFudge?: number;
    m_LightmapIndex?: number;
    m_LightmapIndexDynamic?: number;
    m_StaticBatchInfo?: {
        firstSubMesh: number;
        subMeshCount: number;
    };
    m_LODFadeMode?: number;
    m_CanvasOrder?: number;
};
export declare function bindSortingGroup(root: Object3D, sorting: UnitySorting): void;
export declare let unityIds: UnityIds;
declare const defaults: {
    srp: boolean;
    opaque: number;
    startupObjects: number;
    waterObjects: number;
    effectRuntime: number | undefined;
};
export declare function configureUnitySort(runtime: number, serialized: number, overrides?: Partial<typeof defaults>): void;
export declare function bindMaterial(state: OfficialMaterialState, material: Identity, shader: Identity, space?: string[]): void;
export declare function bindRenderer(owner: object, renderer: number): void;
export declare class UnityDraw {
    readonly state: OfficialMaterialState;
    readonly kind: number;
    readonly slot: number;
    readonly ordinal: number;
    private readonly resource;
    pass: number;
    layer: number;
    queue: number;
    depth: number;
    bucket: number;
    group: number;
    canvas: number;
    compatible: number;
    lod: number;
    batch: number;
    first: number;
    lightmap: number;
    key: number;
    meshSlot: number;
    flags: number;
    hash: number;
    readonly node: {
        index: number;
        renderer: number;
    };
    private readonly sortingGroup;
    readonly ids: {
        material: number;
        shader: number;
        space: string[];
    };
    private readonly identity;
    private generation;
    mesh: number;
    private lastKeywords?;
    constructor(object: Object3D, owner: Object3D, state: OfficialMaterialState, kind: number, slot: number, ordinal: number, resource?: Identity);
    prepare(opaque: boolean, camera: Camera, eye: Vector3, center: Vector3, s: UnitySorting | undefined, keywords: string): void;
}
export declare function compareUnity(a: UnityDraw, b: UnityDraw): number;
export declare function compareMvDraws(a: RenderItem, b: RenderItem): number;
export declare function copyMaterialIds(source: OfficialMaterialState, copy: OfficialMaterialState, shared: boolean): void;
export declare function beginEffectClones(): void;
export declare function instanceMaterial(state: OfficialMaterialState): void;
export {};
