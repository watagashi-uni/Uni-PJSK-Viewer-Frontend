import * as THREE from "three";
import { type RuntimePackageLoadOptions, type RuntimePackageLoadResult } from "../runtime/runtimePackageLoader";
import type { HarukiCostumeShopContent } from "../original/originalContent";
import type { PreviewLightState } from "../data/costumeShopLights";
import { type UtjSpringBoneDebugOptions, type UtjSpringBoneRuntimeSnapshot, type UtjSpringBoneTraceSnapshot } from "./springRuntimeTypes";
import { UnityPrefabSpringRuntime, type SpringTimelineControl } from "./unityPrefabSpringRuntimeAdapter";
import { type RuntimeConstraintDebug } from "./unityConstraintRuntime";
import type { SpringRuntimeMode } from "../config/viewerConfig";
import type { CustomPartSelection } from "../parts/runtimePartComposer";
import { type HarukiHeadOptionalRecipe, type HarukiRuntimeRenderRecipe } from "../kernel/renderRecipe";
import type { RuntimeCombinedCharacterAsset, RuntimeSkinColors } from "../runtime/runtimeTypes";
import { type PjskCameraProfile, type PjskCameraPresetName, type StudioViewerLayout, type RuntimeCameraDebug } from "../costume_shop/cameraPolicy";
import { type NativeMeshInstallDiagnostics } from "./unityPrefabRuntime";
import { CostumeShopRenderStudioLights } from "../costume_shop/renderStudioLights";
import { type CostumeShopViewerLayout } from "../costume_shop/uiParts3DCharacterViewer";
import { type HarukiPartDisplay } from "../costume_shop/headOptionalDisplay";
import { type OfficialCharacter } from "./official/installOfficialCharacter";
import { bindMvCharacter } from "./mv/characterTracks";
import { MvAnimationClips } from "./mv/animation";
import type { MvTimelineRuntime } from "./mv/timeline";
import type { MvWaterEyePresets } from "./mv/waterEye";
import type { MvCastSlot } from "./mv/data";
import { type MvFrameProfile } from "./mv/frameProfile";
export type { PjskCameraProfile, PjskCameraPreset, PjskCameraPresetName, StudioViewerLayout, RuntimeCameraDebug, } from "../costume_shop/cameraPolicy";
import { type CostumeShopMotionSnapshot } from "./costumeShopMotion";
export type SpringTimelineControlState = SpringTimelineControl;
export type PjskPresentationMode = "interactive" | "capture";
export type HarukiCameraControls = {
    readonly target: THREE.Vector3;
    enabled?: boolean;
    readonly minPolarAngle: number;
    readonly maxPolarAngle: number;
    update(): void;
    dispose(): void;
};
export type HarukiCameraControlsFactory = (options: {
    camera: THREE.PerspectiveCamera;
    canvas: HTMLCanvasElement;
    target: THREE.Vector3;
    onChange: (target: THREE.Vector3) => void;
}) => HarukiCameraControls;
export type PjskEngineOptions = {
    container?: HTMLElement;
    canvas?: HTMLCanvasElement;
    initialLight?: PreviewLightState;
    presentationMode?: PjskPresentationMode;
    cameraPreset?: PjskCameraPresetName;
    studioLayout?: StudioViewerLayout;
    cameraProfile?: PjskCameraProfile;
    autoRender?: boolean;
    manageResize?: boolean;
    preserveCanvasResolution?: boolean;
    controlsFactory?: HarukiCameraControlsFactory;
    ktx2TranscoderPath?: string;
    background?: HarukiBackgroundMode;
};
export type HarukiBackgroundMode = "transparent" | "archive";
export type PjskViewerEngineOptions = PjskEngineOptions;
export type Haruki3DEngineOptions = PjskEngineOptions;
export type HarukiRuntimePackageRequest = RuntimePackageLoadOptions & {
    content: HarukiCostumeShopContent;
};
export type HarukiRenderResult = {
    selection: CustomPartSelection;
    combinedCharacter: RuntimeCombinedCharacterAsset;
};
export type HarukiHeadOptionalRenderResult = {
    recipe: HarukiHeadOptionalRecipe;
    headOptional: RuntimeCombinedCharacterAsset;
};
export type HarukiEngineSnapshots = {
    animation: AnimationPlaybackSnapshot;
    springBone: SpringBoneRuntimeSnapshot;
    camera: RuntimeCameraDebug;
    runtimeDebug: RuntimeDebugSnapshot;
    utjSpringBoneTrace?: UtjSpringBoneTraceSnapshot | null;
};
export type CompositionMode = "pending" | "model_combine_setup";
export type CompositionStatus = {
    mode: CompositionMode;
    missingBodyBones: string[];
    missingHeadBones: string[];
};
export type AnimationPlaybackSnapshot = CostumeShopMotionSnapshot & {
    activeClipName: string | null;
    currentTime: number;
    duration: number;
    paused: boolean;
    speed: number;
};
export type RuntimeOutlineShellDebug = {
    meshName: string;
    outlineName: string;
    sourceMaterialKind: string | null;
    sourceMaterialKinds: string[];
    sourceMaterialNames: string[];
    hasVertexColor: boolean;
    vertexColorRedMax: number | null;
    renderOrder: number;
    sourceRenderOrder: number;
    hasTangent: boolean;
    hasUv1: boolean;
    hasUv2: boolean;
    useSecondNormal: boolean[];
    wantsSecondNormal: boolean[];
};
export type RuntimeFaceLightDebug = {
    lightDirection: {
        x: number;
        y: number;
        z: number;
    };
    previewLightDirection: {
        x: number;
        y: number;
        z: number;
    };
    costumeShopLightRotationDegrees: {
        x: number;
        y: number;
        z: number;
    };
    faceRightWorld: {
        x: number;
        y: number;
        z: number;
    };
    faceUpWorld: {
        x: number;
        y: number;
        z: number;
    };
    faceForwardWorld: {
        x: number;
        y: number;
        z: number;
    };
    headHorizontalFromUp: {
        x: number;
        y: number;
    };
    headHorizontalFromRight: {
        x: number;
        y: number;
    };
    headHorizontalFromForward: {
        x: number;
        y: number;
    };
    lightHorizontal: {
        x: number;
        y: number;
    };
    headDotDirectionalLight: {
        x: number;
        y: number;
    };
    faceTbnLight: {
        x: number;
        y: number;
        z: number;
    };
    faceLight: {
        side: number;
        front: number;
    };
    faceSdfLimit: number;
    headYawDegrees: number;
    lightYawDegrees: number;
};
export type RuntimeDebugSnapshot = {
    materialBindingMode: "manifest";
    skinColors?: RuntimeSkinColors | null;
    funit: RuntimeFUnitDebug;
    camera?: RuntimeCameraDebug;
    constraints?: RuntimeConstraintDebug | null;
};
export type RuntimeFUnitDebug = {
    present: boolean;
    scriptCount: number;
    springManagerCount: number;
    springBoneCount: number;
    sphereColliderCount: number;
    capsuleColliderCount: number;
    panelColliderCount: number;
    detectedScripts: string[];
    policy: string;
};
export type SpringBoneRuntimeSnapshot = {
    present: boolean;
    runtimePresent: boolean;
    active: boolean;
    bodyManagerCount: number;
    bodySpringBoneCount: number;
    bodyExtraBoneCount: number;
    bodySphereColliderCount: number;
    bodyCapsuleColliderCount: number;
    bodyPanelColliderCount: number;
    headManagerCount: number;
    headSpringBoneCount: number;
    headExtraBoneCount: number;
    headSphereColliderCount: number;
    headCapsuleColliderCount: number;
    headPanelColliderCount: number;
    characterHairPresent: boolean;
    characterEyePresent: boolean;
    utjRuntime?: UtjSpringBoneRuntimeSnapshot | null;
};
type CombinedCharacterImportOptions = {
    disposeBeforeLoad?: boolean;
};
export type HarukiMvMember = {
    slot: MvCastSlot;
    asset: RuntimeCombinedCharacterAsset;
};
export type HarukiMvPerformer = {
    slot: MvCastSlot;
    root: THREE.Group;
    animator: THREE.Object3D;
    official: OfficialCharacter;
    cameraHeight: number;
    cameraHeelOffset: number;
    animation: ReturnType<typeof bindMvCharacter>;
    ambient: CostumeShopRenderStudioLights["ambient"];
    rim: CostumeShopRenderStudioLights["rim"];
    receivesFormation(formation: number): boolean;
    step(delta: number, seek?: boolean, primeConstraints?: boolean, deferred?: boolean): void;
    join(): void;
    readonly parallel: boolean;
    stepCost(): number;
    springState(): ReturnType<UnityPrefabSpringRuntime["getMvSpringState"]>;
    traceSprings(filters: readonly string[]): void;
    springTrace(): UtjSpringBoneTraceSnapshot | null;
    settleSprings(): void;
    advanceWind(delta: number): void;
    finishWindReplay(): void;
    resetSprings(): void;
    dispose(): void;
};
export declare class Haruki3DEngine {
    private readonly container;
    private readonly ownsCanvas;
    private readonly scene;
    private readonly camera;
    private readonly renderer;
    private readonly controls;
    private readonly cameraTarget;
    private readonly autoRender;
    private readonly preserveCanvasResolution;
    private readonly manageResize;
    private readonly clock;
    private readonly textureLoader;
    private readonly characterRoot;
    private readonly bodySlot;
    private readonly headSlot;
    private readonly sceneReference;
    private capturePresentationEnabled;
    private backgroundMode;
    private archiveBackground;
    private archiveBackgroundBaseUrl;
    private originalProvider;
    private viewportWidth;
    private viewportHeight;
    private viewportPixelRatio;
    private animationFrame;
    private importRevision;
    private customSelectionQueue;
    private customSelectionGeneration;
    private currentCompositionStatus;
    private currentBodyAnimationRoot;
    private costumeShopMotion;
    private mvPerformers;
    private mvMainCast;
    private mvCastRevision;
    private readonly mvLights;
    private costumeShopMotionPaused;
    private costumeShopMotionRoleId;
    private costumeShopMotionType;
    onCostumeShopAnimatorEvaluated: (() => void) | null;
    private costumeShopMotionSpeed;
    private currentRuntimeExtension;
    private currentSpringRuntime;
    private currentExtraBoneRuntime;
    private currentConstraintRuntime;
    private currentSpringTimelineControl;
    private currentPrefabSourceGraph;
    private readonly studioLights;
    private officialCharacter;
    private officialUpdatePending;
    private officialUpdateDone;
    private partDisplay;
    private currentModelKind;
    private currentHeadOptionalAssetId;
    private readonly headOptionalStage;
    private headOptionalStageDirty;
    private cameraClipBeforePartDisplay;
    private springRuntimeMode;
    private masterCharacterHeightMeters;
    private characterModelScaleMeters;
    private readonly tempVector;
    private readonly tempVectorB;
    private readonly tempQuaternion;
    private currentCameraPreset;
    private studioLayout;
    private currentCameraProfile;
    private cameraRootYawDegrees;
    private viewFraming;
    private readonly studioCamera;
    private readonly characterViewer;
    private studioRenderTexture;
    private viewerComposite;
    private viewerCompositeTexture;
    private studioSupersampler;
    private captureOutput;
    private detachViewerInput;
    private readonly drawingBufferSize;
    private cameraDebugChangeCallback;
    private currentLoadedRuntimePackage;
    private lastNativeMeshInstallDiagnostics;
    private lastConstraintSetupDiagnostics;
    private readonly runtimeDebug;
    constructor(containerOrOptions: HTMLElement | PjskEngineOptions, initialLight?: PreviewLightState);
    importCombinedCharacter(characterAsset: RuntimeCombinedCharacterAsset, options?: CombinedCharacterImportOptions): Promise<void>;
    setCharacterYawDegrees(degrees: number): void;
    /**
     * CostumeShop view drag. The game rotates CameraRoot while the assembled
     * character remains in place; rotating characterRoot here makes authored
     * spring chains lag behind and looks like static hair/skirt bones are alive.
     */
    setViewYawDegrees(degrees: number): void;
    setViewZoom(zoom: number): {
        zoom: number;
        heightOffset: number;
    };
    setViewHeightOffset(metres: number): {
        zoom: number;
        heightOffset: number;
    };
    /**
     * The height offsets the view allows at `zoom`, in metres from the view's starting height (the game's top limit).
     * Studio archive layout, up to the game's nearest view (zoom 1 and below): the game's own range, the camera between
     * the bottom and top limits of its zoom (ModelRenderStudio: 0.4..1.25 at the nearest, closing to 0.85 at the
     * farthest, where the view does not move). Closer than that the frame is smaller, so both limits widen by the height
     * it lost: the frame's top and bottom edges reach as far as at the game's nearest view (above the head, below the
     * feet) and no further. Capture poses: -0.5..0.8.
     */
    viewHeightRange(zoom?: number): {
        min: number;
        max: number;
    };
    getViewFraming(): {
        zoom: number;
        heightOffset: number;
    };
    private setViewFraming;
    private applyCameraPose;
    faceCharacterTowardCamera(): void;
    getRuntimeDebugSnapshot(): {
        nativeMeshes: NativeMeshInstallDiagnostics | null;
        constraints: RuntimeConstraintDebug | null;
        funit: RuntimeFUnitDebug;
        camera: RuntimeCameraDebug;
        materialBindingMode: "manifest";
        skinColors?: RuntimeSkinColors | null;
    };
    getCameraDebugSnapshot(): RuntimeCameraDebug;
    onCameraDebugChange(callback: (() => void) | null): void;
    getSpringBoneSnapshot(debugOptions?: UtjSpringBoneDebugOptions): SpringBoneRuntimeSnapshot;
    setUtjSpringBoneTraceFilters(filters: readonly string[], maxEvents?: number): void;
    getUtjSpringBoneTraceSnapshot(): UtjSpringBoneTraceSnapshot | null;
    getAnimationSnapshot(): AnimationPlaybackSnapshot;
    setAnimationPaused(paused: boolean): void;
    setAnimationSpeed(speed: number): void;
    setUtjSpringBoneEnabled(enabled: boolean): void;
    setSpringRuntimeMode(mode: SpringRuntimeMode): void;
    private resetCurrentSpringRuntimeState;
    private isSpringRuntimeEnabled;
    private createSpringRuntime;
    setSpringTimelineControl(control: SpringTimelineControlState | null): void;
    seekAnimationPhase(phase: number): AnimationPlaybackSnapshot;
    seekAnimationLoopPhase(phase: number): AnimationPlaybackSnapshot;
    private prepareSpringRuntimeForAnimationSeek;
    setPresentationMode(mode: PjskPresentationMode): void;
    setCapturePresentation(enabled: boolean): void;
    private stepCharacterDynamics;
    private costumeShopMotionForCurrentStore;
    private providerFor;
    private costumeShopAnimatorRoot;
    private costumeShopRenderedMeshes;
    private loadCostumeShopMotion;
    private applyCostumeShopMotionRole;
    getCostumeShopMotionSnapshot(): CostumeShopMotionSnapshot | null;
    private mvDynamicsBegun;
    beginMvDynamics(delta: number): void;
    stepCaptureFrame(delta: number, advanceAnimation: boolean, primeMvConstraints?: boolean): void;
    setBackgroundMode(mode: HarukiBackgroundMode, content?: HarukiCostumeShopContent): Promise<void>;
    getBackgroundMode(): HarukiBackgroundMode;
    private drawsArchiveBackground;
    getCharacterRoot(): THREE.Group<THREE.Object3DEventMap>;
    getRenderContext(): {
        scene: THREE.Scene;
        camera: THREE.PerspectiveCamera;
        renderer: THREE.WebGLRenderer;
    };
    private precompileTarget;
    precompileScene(): Promise<void>;
    getMvLighting(): CostumeShopRenderStudioLights;
    assembleMvCast(members: readonly HarukiMvMember[], runtime: MvTimelineRuntime, clips: MvAnimationClips, presets: MvWaterEyePresets): Promise<HarukiMvPerformer[]>;
    showMvCast(performers: readonly HarukiMvPerformer[]): void;
    installMvCast(members: readonly HarukiMvMember[], runtime: MvTimelineRuntime, clips: MvAnimationClips, presets: MvWaterEyePresets): Promise<HarukiMvPerformer[]>;
    private mvSpringSeekHold;
    holdMvSpringsOnSeek(run: () => void): void;
    evaluateMvCast(runtime: MvTimelineRuntime, time: number, seek?: boolean, frame?: MvFrameProfile, performers?: readonly HarukiMvPerformer[], resetDynamics?: boolean, dynamicsDelta?: number): void;
    private mvPoseOrder;
    private readonly mvPoseOrderScratch;
    clearMvCast(): void;
    getCanvas(): HTMLCanvasElement;
    waitForPostProcessorReady(): Promise<void>;
    setViewportSize(width: number, height: number): void;
    /**
     * "head_optional": take the separately mounted head accessory off the character and put it in the space on its own,
     * its bounding-sphere center at the world origin, with the orientation it had on the character in the displayed
     * pose. The rest of the character is not drawn and no longer moves the accessory (its own spring bones still
     * run); the camera frames it on the current view yaw (setViewYawDegrees / the viewer drag orbit it; the CostumeShop
     * viewer's zoom does not apply). Nothing is drawn when the loaded recipe has no head accessory.
     * "all": the accessory goes back on the head and the camera preset's own framing returns. The display is kept
     * across loads.
     */
    setPartDisplay(display: HarukiPartDisplay): void;
    getPartDisplay(): HarukiPartDisplay;
    getHeadOptionalStageSnapshot(): {
        meshes: string[];
        center: {
            x: number;
            y: number;
            z: number;
        } | null;
        radius: number | null;
        framedRadius: number;
        cameraPosition: {
            x: number;
            y: number;
            z: number;
        };
    } | null;
    private applyPartDisplayFilter;
    private restoreCameraAfterHeadOptionalStage;
    private reattachHeadOptional;
    private stageHeadOptional;
    renderFrame(camera?: THREE.PerspectiveCamera | THREE.OrthographicCamera, frame?: MvFrameProfile, sortCamera?: THREE.OrthographicCamera | THREE.PerspectiveCamera): void;
    private renderStudioViewer;
    /**
     * The archive viewer's current frame as a PNG, rendered off screen `height` pixels high (default 2048, at most the
     * GPU's texture size; the width follows the canvas): the character square supersampled as on screen, the background
     * as set (transparent stays transparent). The canvas is not touched; its next frame renders as before.
     */
    captureImage(options?: {
        height?: number;
    }): Promise<Blob>;
    private costumeShopViewerLayout;
    private viewerLayout;
    private setStudioZoomFromFraming;
    private usesStudioCamera;
    private isArchiveViewer;
    private isShopViewer;
    private characterViewDistance;
    private resolvePixelRatio;
    private applyPixelRatio;
    private applyStudioCamera;
    private studioCameraState;
    private enterStudioViewer;
    private leaveCostumeShopViewer;
    private attachViewerInput;
    costumeShopViewerTouch(phase: "began" | "moved" | "ended", id: number, x: number, y: number): void;
    getCostumeShopViewerSnapshot(): {
        zoomValue: number;
        zoomMoveValue: number;
        zoomDurationRatio: number;
        cameraLocalPosition: number[];
        cameraRootRotation: number[];
        viewer: {
            touchCount: number;
            collider: "model" | "extended" | "released";
            isZoomIncontinuous: boolean;
            currentPinchCenter: number;
        };
        layout: CostumeShopViewerLayout;
    };
    private updateOfficialFrame;
    private cameraRootRotation;
    private prepareOfficialFrame;
    finishCaptureFrame(): void;
    stepRuntimeFrame(delta: number, options?: {
        advanceAnimation?: boolean;
        elapsedTime?: number;
        primeMvConstraints?: boolean;
    }): void;
    loadRuntimePackage(request: HarukiRuntimePackageRequest): Promise<RuntimePackageLoadResult>;
    loadRenderRecipe(recipe: HarukiRuntimeRenderRecipe): Promise<HarukiRenderResult>;
    loadRenderRecipe(recipe: HarukiHeadOptionalRecipe & {
        content: HarukiCostumeShopContent;
    }): Promise<HarukiHeadOptionalRenderResult>;
    loadRenderRecipe(recipe: HarukiRuntimeRenderRecipe | (HarukiHeadOptionalRecipe & {
        content: HarukiCostumeShopContent;
    })): Promise<HarukiRenderResult | HarukiHeadOptionalRenderResult>;
    private loadHeadOptionalRecipeInternal;
    private importHeadOptionalOnly;
    private enqueueCustomSelectionMutation;
    private applyCustomSelection;
    private loadRenderRecipeInternal;
    getSnapshots(debugOptions?: UtjSpringBoneDebugOptions): HarukiEngineSnapshots;
    destroy(): void;
    private setCameraTarget;
    private syncCameraTarget;
    private applyCostumeShopCharacterHeight;
    applyCameraPreset(name: PjskCameraPresetName, profile?: PjskCameraProfile, layout?: StudioViewerLayout): void;
    shiftCameraRight(amount?: number): void;
    private resetSlotParents;
    private readonly retiredCharacterObjects;
    private readonly retiredOfficialCharacters;
    private retireCharacterSlot;
    private disposeRetiredCharacters;
    private releaseCurrentCharacterResources;
    private prepareCombinedComposition;
    private loadCombinedCharacterAsset;
    private assembleCharacter;
    private assembleMvPerformer;
    private handleResize;
    private render;
    private syncUnityPrefabSourceGraph;
    private syncOfficialModelCombineSetup;
}
export declare function flipAndUnpremultiply(pixels: Uint8Array, width: number, height: number): Uint8ClampedArray<ArrayBuffer>;
