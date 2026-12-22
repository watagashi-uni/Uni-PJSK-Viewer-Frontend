import * as THREE from "three";
export type HarukiPartDisplay = "all" | "head_optional";
export declare const HARUKI_PART_DISPLAYS: readonly HarukiPartDisplay[];
export declare function assertHarukiPartDisplay(display: unknown): asserts display is HarukiPartDisplay;
export declare function isHeadOptionalMesh(object: THREE.Object3D): boolean;
export declare function collectHeadOptionalMeshes(root: THREE.Object3D): THREE.Mesh[];
export declare function findHeadOptionalRoot(meshes: readonly THREE.Mesh[]): THREE.Object3D | null;
export declare function measureMeshBoundingSphere(meshes: readonly THREE.Mesh[]): THREE.Sphere | null;
export declare function headOptionalCameraPose(center: THREE.Vector3, radius: number, viewYawDegrees: number, verticalFovDegrees: number, aspect: number, position?: THREE.Vector3): {
    target: THREE.Vector3;
    position: THREE.Vector3;
    distance: number;
};
export declare class HeadOptionalStage {
    readonly group: THREE.Group<THREE.Object3DEventMap>;
    private detached;
    radius: number;
    constructor();
    get root(): THREE.Object3D<THREE.Object3DEventMap> | null;
    detach(character: THREE.Object3D): boolean;
    reattach(): void;
}
