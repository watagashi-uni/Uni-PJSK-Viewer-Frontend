import * as THREE from "three";
import type { OfficialShaderTable } from "../../materials/official/officialUnityMaterial";
import type { UnityShaderGlobals } from "../../materials/official/unityShaderGlobals";
import type { OriginalBundleStore } from "../../original/originalBundleStore";
import { type OriginalTextureCapabilities } from "../../original/originalTextures";
import { type OriginalBundle } from "../../original/unityBundle";
import { applyUnitySampler } from "../official/installOfficialCharacter";
import { OfficialCharacterRenderer, type OfficialRendererSource } from "../official/officialCharacterRenderer";
import { OfficialMaterialState } from "../official/officialMaterialState";
import { type MvFields, type MvObject } from "./timeline";
type UnityPoint = {
    x: number;
    y: number;
};
type MvRect = {
    width: number;
    height: number;
    pivot: UnityPoint;
};
export type MvPrefab = {
    root: THREE.Object3D;
    renderer: OfficialCharacterRenderer;
    states: OfficialMaterialState[];
    meshes: THREE.Mesh[];
    materialAssets: ReadonlyMap<OfficialMaterialState, string>;
    rendererClassFor(node: THREE.Object3D): number | undefined;
    rendererSortingFor(node: THREE.Object3D): OfficialRendererSource["sorting"];
    materialsFor(node: THREE.Object3D): readonly OfficialMaterialState[];
    componentsNamed<T extends MvFields>(name: string): {
        node: THREE.Object3D;
        fields: T;
        pathId: bigint;
    }[];
    nodes: ReadonlyMap<bigint, THREE.Object3D>;
    rects: ReadonlyMap<THREE.Object3D, MvRect>;
    dispose(): void;
};
export declare function loadMvShaderTable(name: string): Promise<OfficialShaderTable>;
export declare class MvPrefabLoader {
    readonly store: OriginalBundleStore;
    readonly globals: UnityShaderGlobals;
    private readonly caps;
    private readonly shaderTable;
    readonly diagnostics: Set<string>;
    private readonly textures;
    private readonly geometries;
    private readonly geometryResources;
    constructor(store: OriginalBundleStore, globals: UnityShaderGlobals, caps: OriginalTextureCapabilities, shaderTable?: (name: string) => Promise<OfficialShaderTable>, diagnostics?: Set<string>);
    instantiate(bundle: OriginalBundle, asset: MvObject["object"], substituteShader?: (shader: string) => string, alternate?: OfficialShaderTable, owner?: string, liveEffect?: boolean): Promise<MvPrefab>;
    dispose(): void;
    mesh(ref: MvObject): {
        geometry: THREE.BufferGeometry;
        bindPoses: Float32Array;
    };
    loadTexture(ref: MvObject, property?: Parameters<typeof applyUnitySampler>[1]): Promise<THREE.Texture>;
    material(ref: MvObject, substituteShader?: (shader: string) => string): Promise<OfficialMaterialState>;
}
export {};
