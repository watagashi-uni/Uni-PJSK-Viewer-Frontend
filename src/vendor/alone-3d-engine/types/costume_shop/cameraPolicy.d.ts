import * as THREE from "three";
export type PjskCameraPreset = "studio" | "capture";
export type StudioViewerLayout = "archive" | "costume-shop";
export type PjskCameraPresetName = PjskCameraPreset | "default" | "costume-shop" | "costume-viewer";
/**
 * A preset name as hosts and older configs give it: "studio" / "capture", the former "costume-viewer" (studio,
 * archive), "costume-shop" (studio, costume-shop) and "default" (the removed hand-fitted framing: studio, archive).
 * Anything else is null.
 */
export declare function resolveCameraPreset(name: unknown): {
    preset: PjskCameraPreset;
    layout: StudioViewerLayout;
} | null;
/**
 * The studio archive viewer's height offsets at host `zoom` (setViewZoom), in metres from its starting height (the
 * game's top limit). Up to the game's nearest view (zoom 1 and below) the game's own range: the camera between the
 * bottom and top limits of its zoom (0.4..1.25 at the nearest, closing to 0.85 at the farthest, where the view does
 * not move). Closer than that the frame is smaller, so both limits widen by the height it lost: the frame's top and
 * bottom edges reach as far as at the game's nearest view (above the head, below the feet) and no further.
 */
export declare function studioViewHeightRange(zoom: number): {
    min: number;
    max: number;
};
/**
 * The height in metres the studio archive viewer's square frame shows at the character (on the CameraRoot axis) at
 * host `zoom`: the game's zoom below 1 (its camera from NearZ back to FarZ), a closer camera above. A host turns a
 * drag into setViewHeightOffset metres with it (this height over the square's pixels).
 */
export declare function studioViewFrameHeight(zoom: number): number;
export type PjskCameraProfile = "official-default" | "full-body" | "legacy-cloud";
export type RuntimeCameraDebug = {
    preset: PjskCameraPreset;
    profile: PjskCameraProfile | null;
    characterRootYawDegrees: number;
    costumeShopState: {
        cameraRootYawDegrees: number;
        zoomValue: number;
        zoomMoveValue: number;
        zoomRatio: number;
        localCameraPosition: {
            x: number;
            y: number;
            z: number;
        };
        localCameraRotationYDegrees: number;
    } | null;
    position: {
        x: number;
        y: number;
        z: number;
    };
    target: {
        x: number;
        y: number;
        z: number;
    };
    offset: {
        x: number;
        y: number;
        z: number;
    };
    distance: number;
    polarDegrees: number;
    azimuthDegrees: number;
    fovDegrees: number;
    aspect: number;
    zoom: number;
    minPolarDegrees: number;
    maxPolarDegrees: number;
    masterCharacterHeightMeters: number;
    characterModelScaleMeters: number;
};
type CostumeShopCameraPose = {
    target: THREE.Vector3;
    position: THREE.Vector3;
    fov: number;
    costumeShopState: {
        cameraRootYawDegrees: number;
        zoomValue: number;
        zoomMoveValue: number;
        zoomRatio: number;
        localCameraPosition: THREE.Vector3;
        localCameraRotationYDegrees: number;
    } | null;
};
export declare function getCostumeShopCameraPose(profile: PjskCameraProfile, cameraRootYawDegrees?: number, characterHeightMeters?: number): CostumeShopCameraPose;
export declare function shiftCameraPoseRight(position: THREE.Vector3, target: THREE.Vector3, amount: number, characterModelScale: number): {
    target: THREE.Vector3;
    position: THREE.Vector3;
};
export {};
