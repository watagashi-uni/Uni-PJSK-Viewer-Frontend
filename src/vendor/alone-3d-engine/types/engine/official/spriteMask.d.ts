import * as THREE from "three";
export type SpriteMask = {
    node: THREE.Object3D;
    texture: THREE.Texture;
    cutoff: number;
    plane: THREE.Matrix4;
};
export type SpriteMaskBinding = {
    masks: SpriteMask[];
    inside: boolean;
};
export declare function bindSpriteMasks(material: THREE.ShaderMaterial, binding: SpriteMaskBinding): void;
export declare function updateSpriteMasks(material: THREE.ShaderMaterial, binding: SpriteMaskBinding, camera: THREE.Camera, viewport: THREE.Vector4): void;
