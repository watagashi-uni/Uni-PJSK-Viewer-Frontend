import { type HarukiContentRequest } from "../content";
import type { HarukiMvRuntime } from "./HarukiMvRuntime";
export declare const HARUKI_MV_BRIDGE_OBJECT = "HarukiMvBridge";
/** Sekai.AssetBundleElement: one row of the version's AssetBundleInfo, as the player resolved it. */
export type HarukiOriginalAssetBundleElement = {
    bundleName: string;
    cacheFileName: string;
    cacheDirectoryName: string;
    hash: string;
    category: string;
    /** Unity bundle CRC: CRC-32 of the decompressed block data. */
    crc: number;
    /** Size of the decrypted UnityFS file. */
    fileSize: number;
    dependencies: string[];
    paths: string[];
    isBuiltin: boolean;
    isRelocate: boolean;
    /** ROW (tw/kr/cn) catalogs only. */
    md5Hash?: string;
    downloadPath?: string;
};
/** Bytes handed to the player: copied once into its heap. A Response must be ok; its body is read whole. */
export type HarukiOriginalBytes = ArrayBuffer | ArrayBufferView | Blob | Response;
/** Bytes, or a URL (string or URL object) the player fetches itself. */
export type HarukiOriginalBytesSource = HarukiOriginalBytes | string | URL;
export type HarukiAssetBundleInfoSummary = {
    version: string;
    os: "android" | "ios" | "";
    bundleCount: number;
};
export type HarukiOriginalBundleSetRequest = {
    /** Bundles the caller's original logic needs; their dependencies come from the AssetBundleInfo. */
    roots: string[];
    /** Required when the AssetBundleInfo does not state its os (the ROW JSON catalogs). */
    os?: "android" | "ios";
    /**
     * Supplies one bundle the player asked for: the original bundle's bytes, decrypted (UnityFS) or as the game's
     * encrypted bytes, or a URL serving them. Requests arrive in load order, a window at a time; answers may come in
     * any order. `signal` aborts when the load ends early.
     */
    provideBundle(bundle: HarukiOriginalAssetBundleElement, context: {
        version: string;
        signal: AbortSignal;
    }): HarukiOriginalBytesSource | Promise<HarukiOriginalBytesSource>;
    /** The whole load order, once, before the first request. */
    onPlan?(bundles: HarukiOriginalAssetBundleElement[], version: string): void;
    /**
     * StreamingLive only: the bundle already converted for this WebGL player (the host's own conversion cache), as a
     * URL serving it or as a Blob (for example a File the host downloaded to local storage), or undefined to supply the
     * original bundle through provideBundle.
     */
    provideWebGlBundle?(bundle: HarukiOriginalAssetBundleElement, context: {
        signal: AbortSignal;
    }): string | URL | Blob | undefined | Promise<string | URL | Blob | undefined>;
    /** Aborting cancels the load in the player. */
    signal?: AbortSignal;
};
export type HarukiMysekaiPlayer = {
    userId: string;
    nickname: string;
    avatarCostumeId?: number;
    avatarAccessoryId?: number;
    avatarSkinColorId?: number;
    avatarCoordinateId?: number;
    position: {
        x: number;
        y: number;
        z: number;
    };
    yawDegrees?: number;
};
export type HarukiMysekaiFixturePlacement = {
    uniqueId: string;
    mysekaiFixtureId: number;
    textureId: number;
    rotation: 0 | 90 | 180 | 270;
    layoutType?: string;
    position: {
        x: number;
        y: number;
        z: number;
    };
};
export type HarukiMysekaiSiteHousingLayout = {
    siteId: number;
    layout: HarukiMysekaiFixturePlacement[];
    surfaceAppearances?: {
        mysekaiFixtureSurfaceAppearanceType: "wall_appearance" | "floor_appearance";
        mysekaiFixtureId: number;
        textureId: number;
    }[];
};
export type HarukiMysekaiInventoryItem = {
    /** Original ContentListType: fixture 6, material 7, item 8, tool 9. */
    contentType: 6 | 7 | 8 | 9;
    id: number;
    textureId?: number;
    quantity: number;
    durability?: number;
    uniqueId?: string;
    obtainedAt?: number;
};
export type HarukiMysekaiUserState = {
    userId: string;
    nickname: string;
    isOwner: boolean;
    rank: number;
    boostStamina: number;
    inventoryCapacity: number;
    /** Total rank EXP; when omitted the HUD derives it from rankProgress. */
    rankExp?: number;
    rankProgress?: number;
    enhancedStamina?: boolean;
    staminaProgress?: number;
    inventory: HarukiMysekaiInventoryItem[];
    layout: HarukiMysekaiFixturePlacement[];
    /**
     * The house rooms' layouts (original UserMysekaiSiteHousingLayout) for sites 2..4 (1F..3F): every layout type
     * (floor, rug, wall_front/back/right/left) plus the wallpaper and floor surface appearances.
     */
    siteLayouts?: HarukiMysekaiSiteHousingLayout[];
    presets?: {
        slotId: number;
        name: string;
        imageUrl?: string;
        locked: boolean;
        layout: HarukiMysekaiFixturePlacement[];
    }[];
    blueprintIds?: number[];
    unlockedPhenomenaIds?: number[];
    photoDecorationIds?: number[];
    /** Favorite avatar motion IDs in slot order; the original photo selector uses the first five. */
    avatarMotionIds?: number[];
    photos?: {
        id: string;
        name: string;
        imageUrl?: string;
        decorationId?: number;
        createdAt: number;
    }[];
    /**
     * The character talks the account has, with read state (the game receives them from the server when characters
     * visit). Visiting characters draw their tweets and talks from this list; omitted means none.
     */
    characterTalks?: {
        talkId: number;
        isRead: boolean;
    }[];
};
export type HarukiMysekaiHostPage = {
    title?: string;
    emptyText?: string;
    items?: {
        key?: string;
        id: number;
        name: string;
        description?: string;
        contentType: number;
        textureId?: number;
        quantity?: number;
        locked?: boolean;
        canApply?: boolean;
    }[];
    options?: {
        field: string;
        label?: string;
        id: number;
        value: number;
        enabled?: boolean;
    }[];
};
/** kind "ReadCharacterTalk": the talk whose id is itemId was read to the end (NPCTalkFinishReadService). */
export type HarukiMysekaiHostAction = {
    actionId: string;
    kind: string;
    screenType: number;
    contentType: number;
    itemId: number;
    textureId: number;
    quantity: number;
    slotId: number;
    option: number;
    key: string;
    text: string;
    payload: string;
    enabled: boolean;
    /** SaveLayout: the site the layout belongs to (1 the home, 2..4 a house floor). */
    siteId: number;
    layout?: HarukiMysekaiFixturePlacement[];
    /** SaveLayout on a floor: its wall and floor appearances. */
    surfaceAppearances?: HarukiMysekaiSiteHousingLayout["surfaceAppearances"];
};
export type HarukiMysekaiHostResult = {
    userState?: HarukiMysekaiUserState;
    page?: HarukiMysekaiHostPage;
    photo?: {
        id: string;
        name: string;
        imageUrl?: string;
        decorationId?: number;
        createdAt: number;
    };
};
export type HarukiMysekaiInput = {
    kind: "move";
    value: {
        x: number;
        y: number;
    };
    touching: boolean;
} | {
    kind: "gesture";
    gesture: 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256;
    state: 0 | 1 | 2;
    position: {
        x: number;
        y: number;
    };
    value?: {
        x: number;
        y: number;
    };
    delta?: number;
} | {
    kind: "reset-camera";
};
export type HarukiMysekaiWorldRequest = Pick<HarukiOriginalBundleSetRequest, "provideBundle" | "onPlan" | "signal" | "os"> & {
    masterData: HarukiOriginalBytesSource | Record<string, unknown[]>;
    player?: HarukiMysekaiPlayer;
    /** Supplying a player and this snapshot enables the original HUD and subpages. */
    userState?: HarukiMysekaiUserState;
    /**
     * The player build's MySEKAI UI AssetBundles (built with the player into `Build/MysekaiUI/`). Defaults to that
     * directory beside the runtime's data file; only the UI (userState) needs them.
     */
    uiBundleUrl?: string | URL;
    /** Account operations are completed only when this handler resolves successfully. */
    onAction?(action: HarukiMysekaiHostAction, signal: AbortSignal): Promise<HarukiMysekaiHostResult> | HarukiMysekaiHostResult;
    siteId: number;
    /** Omit to use the highest released level in the supplied master data. */
    siteLevel?: number;
    /** House level of the floor a home world keeps loaded (SiteManager.LoadHousingSits); default the highest released. */
    roomSiteLevel?: number;
    phenomenaId: number;
    /** Required for the home (site 1). The house rooms (sites 2..4) have no Gate. */
    gate?: {
        gateId: number;
        skinId?: number;
        /** The host supplies the saved fixture placement; no server layout is assumed. */
        layout: {
            mysekaiFixtureId: number;
            position: {
                x: number;
                y: number;
                z: number;
            };
            rotation: 0 | 90 | 180 | 270;
            textureId?: number;
            mysekaiUniqueId?: string;
        };
    };
    onBundles?(phase: "world" | "visitors" | "phenomena", info: {
        bundleCount: number;
        skipped: string[];
        catalogDifferences: string[];
    }): void;
};
export type HarukiMysekaiGridSize = {
    width: number;
    height: number;
    depth: number;
};
export type HarukiMysekaiState = {
    requestId?: string;
    siteId: number;
    siteLevel: number;
    gridSize: HarukiMysekaiGridSize | null;
    phenomenaId: number;
    gateId: number;
    gateState: "closed" | "entering" | "idle";
    /** Native prepared/registered characters; this does not imply every entry Timeline played or each character is visible. */
    characterUnitIds: number[];
    /** Cumulative characters that completed the original Gate entry flow. */
    enteredCharacterUnitIds: number[];
    loaded: boolean;
    hasPlayer: boolean;
    playerPosition: {
        x: number;
        y: number;
        z: number;
    };
    playerActionState: number;
    /** The HUD's first action button (Talk 1, GimmickFixture 2, HouseEntry 5, GoHomeSite 18), 0 when none. */
    actionButton: number;
    cameraMode: number;
    /** FieldCamera yaw in degrees; the joystick's forward is the camera's forward on the ground. */
    cameraYaw: number;
    uiScreen: number;
    /** A character talk is playing (talk screen and talk camera). */
    talking: boolean;
    /** Visiting characters that completed their Gate entry: position and NPCActionStateType (Idle 0, AutoMove 1, Talk 4, Rest 7, Tweet 9). */
    characters: {
        characterUnitId: number;
        position: {
            x: number;
            y: number;
            z: number;
        };
        actionState: number;
        aiTalkType: number;
        aiTalkId: number;
        /** MysekaiSiteType the character is on (home 0, floors 1..3) and whether it is shown. */
        siteType: number;
        visible: boolean;
    }[];
};
export type HarukiMysekaiPhenomenaOptions = {
    signal?: AbortSignal;
    /** Crossfade duration; defaults to zero. */
    transitionSeconds?: number;
};
export type HarukiMysekaiCameraRequest = {
    yawDegrees: number;
    pitchDegrees: number;
    distance: number;
    target?: {
        x: number;
        y: number;
        z: number;
    };
};
type HarukiVector3 = {
    x: number;
    y: number;
    z: number;
};
/**
 * Repo-only viewer camera over an MV's authored camera; the game's MV camera is only its Timeline. Positions are world
 * space, as reported by getViewerCameraState. `fieldOfView` is vertical degrees at 16:9 (the authored unit; narrower
 * screens widen it like authored shots). The choice applies to every MV player (main and CutIns) until changed.
 */
export type HarukiMvViewerCameraTarget = {
    kind: "point";
    point: HarukiVector3;
    offset?: HarukiVector3;
}
/** `slot` is the formation slot (0-based), the numbering the game's camera height targets use. */
 | {
    kind: "character";
    slot: number;
    bone?: "head" | "hip" | "position";
    offset?: HarukiVector3;
}
/**
 * The set the authored camera is filming: visible characters are grouped by their feet (within 10 m of each other),
 * the group nearest the authored camera gives the area, and its centre holds until that group's centre is more than
 * 10 m away. Follows MVs that perform on several sets at once and cut between them (610: x = -50 / 0 / +50). Before
 * any performer is seen the authored shot shows.
 */
 | {
    kind: "area";
    offset?: HarukiVector3;
}
/**
 * Several formation slots, e.g. whoever is singing: the centre of the feet of those on stage, restricted to the set
 * nearest the followed centre (a character duplicated on another set does not pull it away). With `framing` they
 * are framed like an area group, and changing the slots slides the camera instead of cutting.
 */
 | {
    kind: "characters";
    slots: number[];
    offset?: HarukiVector3;
};
export type HarukiMvViewerCameraFocus = "target" | "original" | {
    distance: number;
};
/**
 * Orbit around an `area` target only: frame the filmed group like the game's wide shots and follow it on a rail.
 * `distance` is then ignored: the camera stands at the nearest distance where every performer of the group, with `margin`
 * metres either side, fits the 16:9 frame width in perspective, kept between the distances that make the frame
 * [minHeight, maxHeight] metres tall at the group (defaults 2.8 / 5.1, the game's front wide shots' middle half).
 * The camera keeps its angles, slides after the group once its centre is more than `deadZone` m away (0.75) easing in
 * over `smoothSeconds` (1.5), ignores distance changes under 10% and cuts at once to a new area.
 */
export type HarukiMvViewerCameraFraming = {
    minHeight?: number;
    maxHeight?: number;
    margin?: number;
    deadZone?: number;
    smoothSeconds?: number;
};
export type HarukiMvViewerCamera = {
    mode: "original";
}
/** Fixed view of the main stage and its non-insert cast. All three angles share the same stage cues. */
 | {
    mode: "fullFront";
    stageAngle?: "front" | "left" | "right";
    pitchDegrees?: number;
}
/** Walk on the stage plane. Yaw is relative to the starting preset; positive yaw turns right. */
 | {
    mode: "stageFree";
    stageAngle?: "front" | "left" | "right";
    pitchDegrees?: number;
    yawDegrees?: number;
    moveForward?: number;
    moveRight?: number;
}
/** Looks at `target` when given, otherwise uses `eulerAngles` (Unity degrees). */
 | {
    mode: "fixed";
    position: HarukiVector3;
    eulerAngles?: HarukiVector3;
    target?: HarukiMvViewerCameraTarget;
    rollDegrees?: number;
    fieldOfView?: number;
    focus?: HarukiMvViewerCameraFocus;
}
/** On a sphere around `target`: yaw/pitch in Unity degrees, looking at the target. */
 | {
    mode: "orbit";
    target: HarukiMvViewerCameraTarget;
    yawDegrees: number;
    pitchDegrees: number;
    distance: number;
    rollDegrees?: number;
    fieldOfView?: number;
    focus?: HarukiMvViewerCameraFocus;
    framing?: HarukiMvViewerCameraFraming;
};
export type HarukiMvViewerFocus = {
    /** Formation slots (0-based) to look at: the centre of those on stage, on the set nearest the last focus point. */
    slots: number[];
    /** World-space offset from their feet centre (default 1.3 m up, about chest height). */
    offset?: HarukiVector3;
    /** Easing time constant of the turn (default 0.6 s; 0 snaps). */
    smoothSeconds?: number;
};
export type HarukiMvViewerCameraState = {
    requestId: string;
    mode: "original" | "fixed" | "orbit" | "fullFront" | "stageFree";
    supportsStageFree?: boolean;
    stageGridEnabled?: boolean;
    /** Frame shared by the metre grid and stage cameras. Present on players with a stage grid. */
    stageOrigin?: HarukiVector3;
    stageEulerAngles?: HarukiVector3;
    stageAngle?: "front" | "left" | "right";
    /** Present on players with adjustable stage-camera pitch. Positive angles look down. */
    stagePitchDegrees?: number;
    /** False before an MV is loaded; the other fields are then zero. */
    hasPlayer: boolean;
    mvId: number;
    isCutIn: boolean;
    /** False when the viewer camera fell back to the authored shot (its target character is not in this MV/CutIn). */
    overriding: boolean;
    /** This frame's authored camera, as the game would show it. */
    authoredPosition: HarukiVector3;
    authoredEulerAngles: HarukiVector3;
    authoredFieldOfView: number;
    authoredFocusDistance: number;
    /** The camera as last shown (Unity vertical fieldOfView after the aspect adjustment). */
    cameraPosition: HarukiVector3;
    cameraEulerAngles: HarukiVector3;
    cameraFieldOfView: number;
    /** The performers' area last resolved for an `area` target. */
    hasArea: boolean;
    area: HarukiVector3;
    /** Auto framing: the followed group centre and the camera distance. */
    framing: boolean;
    framedCentre: HarukiVector3;
    framedDistance: number;
    /** The focus layer: its slots, whether it turns the camera this frame, and the point it looks at. */
    focusSlots?: number[];
    focusing?: boolean;
    focusPoint?: HarukiVector3;
    characters: {
        slot: number;
        characterIndex: number;
        head: HarukiVector3;
        hip: HarukiVector3;
        position: HarukiVector3;
    }[];
};
export type HarukiVirtualLiveShowRequest = Pick<HarukiOriginalBundleSetRequest, "provideBundle" | "onPlan" | "signal" | "os"> & {
    virtualLiveId: number;
    /**
     * The game's master rows the boot reads (virtualLives, musicVocals, musics, character3ds, costume3ds, costume3dModels,
     * gameCharacters, gameCharacterUnits): an object of tables, its JSON bytes, or a URL. Rows a live does not use may be
     * left out; a missing row fails the boot where the game's would.
     */
    masterData: HarukiOriginalBytesSource | Record<string, unknown[]>;
    /** The local viewer (same profile as StreamingLive): the local avatar's costume, accessory, skin colour and penlight. */
    viewer?: HarukiStreamingLiveViewerProfile;
    /**
     * Session fields the game takes from its server or the user's settings: players, cameraControl, ui, shout, the
     * local avatar's placement, item display options, camera and monitor settings. Audience, items, logout time and the
     * local avatar's appearance come from master data (configs, penlightColors, avatarMotions, avatarCostumes,
     * avatarAccessories, avatarSkinColors, avatarCoordinates, penlights and the live's virtualItems).
     */
    venue?: Record<string, unknown>;
    /** The game starts in the lobby; the player skips it unless this is true. */
    includeLobby?: boolean;
    /** After each of the two downloads (the game's pre-download and its main download). */
    onBundles?(phase: "pre-download" | "download", info: {
        bundleCount: number;
        skipped: string[];
        catalogDifferences: string[];
    }): void;
};
/** Sekai.UserCharacterCostume3D: the 3D costume a user dresses a character in (costume3ds ids, models of `unit`). */
/** `mv-ready`: sent only once every player (the main MV and each cut-in) has drawn and its characters are complete. */
export type HarukiMvReady = {
    requestId?: string;
    musicId: number;
    cutInCount: number;
    /** Main formation in slot order, including inserts (players supporting original-cast boot). */
    characterIds?: number[];
    durationSeconds: number;
    /** Every cut-in the MVData declares, in order; `loaded` ones can be switched with setCutInEnabled. */
    cutIns: {
        cutInOrder: number;
        musicId: number;
        loaded: boolean;
        enabled: boolean;
        characterIds?: number[];
    }[];
};
export type HarukiMvCostume3D = {
    characterId: number;
    unit: string;
    headCostume3dId: number;
    hairCostume3dId: number;
    bodyCostume3dId: number;
};
export type HarukiMvDownloadProgress = {
    receivedBytes?: number;
    totalBytes?: number;
    completedFiles: number;
    totalFiles: number;
    finalPlan: boolean;
};
/** The host fills its local store before Unity opens any bundle in this phase. */
type MvLoadingOptions = {
    loadToken: string;
    preparePlan(bundles: HarukiOriginalAssetBundleElement[], version: string, finalPlan: boolean): Promise<void>;
};
export type HarukiMvShowRequest = Pick<HarukiOriginalBundleSetRequest, "provideBundle" | "onPlan" | "signal" | "os"> & {
    loading?: MvLoadingOptions;
    musicId: number;
    /** The vocal the user picked: its music/long bundle is the BGM. */
    musicVocalId: number;
    /**
     * The game's master rows the boot reads (musics, musicVocals, gameCharacters, gameCharacterUnits, costume3ds,
     * costume3dModels, plus character3ds for original cast): an object of tables, its JSON bytes, or a URL. Rows the MV does not use may be left out.
     */
    masterData: HarukiOriginalBytesSource | Record<string, unknown[]>;
    /** Override the authored cast with one costume per serialized slot, including inserts. */
    members?: HarukiMvCostume3D[];
    /** Ordered deck, up to five distinct characters. Supply musicVideoCharacters for the song's dance priority. */
    deck?: HarukiMvCostume3D[];
    /** Current costumes by character and unit, including characters filling vacant slots. */
    wearing?: HarukiMvCostume3D[];
    /** Applied after deck fill. Slot is the zero-based index in MVData.characterInfos. */
    slotOverrides?: {
        slot: number;
        member: HarukiMvCostume3D;
    }[];
    /** One-based another3dmvCutIns.cutInNo values to enable for this MV, dressed from the formation. */
    anotherCutInOrders?: number[];
    /**
     * The cut-ins the deck unlocks (Another cut-ins play only when listed; Normal ones always play), each optionally with
     * the member that plays it; without one the player takes the formation member of the cut-in's character.
     */
    cutIns?: {
        musicId: number;
        member?: HarukiMvCostume3D;
    }[];
    /** Host switch; the game has none, so only an explicit false turns cut-ins off. */
    enableCutIns?: boolean;
    bestEffortCutIns?: boolean;
    canSkipDisplayMusicInfo?: boolean;
    /** The opening overlay's text; its jacket comes from the music row. Absent: no overlay. */
    musicInfo?: HarukiMvMusicInfo;
    /** After each download: the MVData, the cut-in MVData, then the main download. */
    onBundles?(phase: "mv-data" | "cut-in-mv-data" | "download", info: {
        bundleCount: number;
        skipped: string[];
        catalogDifferences: string[];
    }): void;
};
/** ADR 0002 scene part: an original MV's part, or external content (the environment only, for now). */
export type HarukiScenePart = {
    kind: "original";
    mvData: number;
} | {
    kind: "external";
    format: string;
    uri: string;
};
export type HarukiScenePerformer = {
    member: HarukiMvCostume3D;
    motion: {
        kind: "original";
        mvData: number;
        slot: number;
    } | {
        kind: "external";
        format: "haruki-pjsk-bone-curves/1" | "haruki-pjsk-bone-curves/2";
        uri: string;
        startTime?: number; /** Scene translation in meters, applied after motion sampling. */
        positionOffset?: HarukiVector3;
    };
};
/** Music is optional; external uri contains music.json and the original CRI ACB/AWB bytes. */
export type HarukiSceneMusic = {
    kind: "original";
    musicVocalId: number;
} | {
    kind: "external";
    format: "cri-acb/1" | "audio-file/1" | "unity-audioclip/1";
    uri: string; /** Song time = show time + offset, in seconds. */
    offset?: number;
};
/**
 * ADR 0002 scene: a show assembled from independent parts. environment = stage + its lighting (an original MV's, or an
 * external stage such as haruki-external-stage/1 with PJSK's default lights); camera / effects = an original MV's
 * Camera / Effect timeline, or none (the viewer camera frames the scene); cast = performers in show-slot order, each with its own
 * costume and performance; mvData takes every original MV slot, with optional costume overrides. No cut-ins.
 */
export type HarukiSceneRecipe = {
    environment: HarukiScenePart;
    camera?: {
        kind: "original";
        mvData: number;
    };
    effects?: {
        kind: "original";
        mvData: number;
    };
    cast: {
        performers: HarukiScenePerformer[];
    } | {
        mvData: number;
        members?: HarukiMvCostume3D[];
    };
    music?: HarukiSceneMusic;
    /** Shorthand for music: { kind: "original", musicVocalId }; explicit music takes precedence. */
    musicVocalId?: number;
    /** Show length in seconds; otherwise the longest music, performer motion or Character/Camera/Effect timeline. */
    duration?: number;
};
export type HarukiSceneRequest = Pick<HarukiOriginalBundleSetRequest, "provideBundle" | "onPlan" | "signal" | "os"> & {
    loading?: MvLoadingOptions;
    /** MV master tables, including character3ds when the player derives an original cast. */
    masterData: HarukiOriginalBytesSource | Record<string, unknown[]>;
    scene: HarukiSceneRecipe;
    /** Supplies one file of external content; defaults to the reference uri as a URL base (contentFileUrl). */
    provideContent?(request: HarukiContentRequest, options: {
        signal: AbortSignal;
    }): HarukiOriginalBytesSource | Promise<HarukiOriginalBytesSource>;
    onBundles?(phase: "mv-data" | "download", info: {
        bundleCount: number;
        skipped: string[];
        catalogDifferences: string[];
    }): void;
};
export type HarukiMvPrefabRequest = {
    bundleName: string;
    assetName: string;
};
export type HarukiMvAssetRequest = {
    bundleName: string;
    assetName: string;
};
export declare const HARUKI_MV_RENDER_PRESETS: {
    readonly "720p": {
        readonly width: 1280;
        readonly height: 720;
    };
    readonly "1080p": {
        readonly width: 1920;
        readonly height: 1080;
    };
    readonly "1440p": {
        readonly width: 2560;
        readonly height: 1440;
    };
    readonly "4k-uhd": {
        readonly width: 3840;
        readonly height: 2160;
    };
};
export type HarukiMvFixedRenderResolution = keyof typeof HARUKI_MV_RENDER_PRESETS;
type HarukiMvRenderTiming = {
    refreshRate: number;
    use120Fps: boolean;
    /**
     * False (default): the profile's rate is the viewer's explicit limit and overrides the game.
     * True: start at that rate, then follow the game's own CP.FramerateUtility.SetFrameRate
     * (StreamingLive / Virtual Live quality: high 60, default 30, low 30).
     */
    followGameFrameRate?: boolean;
    /** Original MV quality; fixed output sizes default to the existing high quality. */
    quality?: "default" | "high" | "virtual-live-default";
};
type HarukiMvDeviceRenderProfileRequest = HarukiMvRenderTiming & {
    resolution?: "device";
    width: number;
    height: number;
    dpi: number;
    quality: "default" | "high" | "virtual-live-default";
    playMode: "ingame-3dmv" | "music-video";
};
type HarukiMvFixedRenderProfileRequest = HarukiMvRenderTiming & {
    resolution: HarukiMvFixedRenderResolution;
};
type HarukiMvCustomRenderProfileRequest = HarukiMvRenderTiming & {
    resolution: "custom";
    width: number;
    height: number;
};
export type HarukiMvRenderProfileRequest = HarukiMvDeviceRenderProfileRequest | HarukiMvFixedRenderProfileRequest | HarukiMvCustomRenderProfileRequest;
export type HarukiMvRenderProfile = {
    renderWidth: number;
    renderHeight: number;
    postEffectWidth: number;
    postEffectHeight: number;
    targetFrameRate: number;
};
/**
 * Loader scheduling knobs (Unity LoaderTuning). They change scheduling and storage only, never the
 * loaded content; fields left out take Unity's defaults. Applied to the next bundle-set load.
 */
export type HarukiMvLoaderTuning = {
    traceLoadMemory: boolean;
    mvDownloads: number;
    mvPrefetchBytes: number;
    mvSyncLoad: boolean;
    /** Converted bundles held while their ASTC mips decode and later bundles convert (synchronous loads; 1 = one at a time). */
    mvConvertAhead: number;
    keepSourceLz4: boolean;
    /** Converted archives reach Unity as LZ4 blocks compressed in the worker pool (false: Unity compresses them on the main thread). */
    lz4Blocks: boolean;
    /** Atom voices decode their next HCA subframes on a job worker between server passes (same subframes, same order). */
    audioDecodeAhead: boolean;
    gcEveryBundles: number;
    /** ASTC mip decodes in this many Web Workers; 0 decodes on the main thread. */
    astcWorkers: number;
    /** Log a SHA-256 over every converted bundle (for comparing tunings). */
    checksum: boolean;
    /** Compare original bundles' CRC with their AssetBundleInfo rows and report differences (the game does not check). */
    catalogCrc: boolean;
    slDownloads: number;
    slPrefetchBytes: number;
    slExpandedBytes: number;
    slFrameBudgetMs: number;
    slPrefetchArchive: boolean;
    slLazyOpen: boolean;
    slOnDemand: boolean;
    slLogOpens: boolean;
};
/** The opening overlay (MusicInfoView) of an MV: texts, and optionally the jacket and wording overrides. */
export type HarukiMvMusicInfo = {
    title: string;
    lyricist?: string;
    composer?: string;
    arranger?: string;
    vocalText?: string;
    difficulty?: string;
    jacketBundleName?: string;
    jacketAssetName?: string;
    creatorWordingFormat?: string;
    singerWordingFormat?: string;
    playStartEffectEnabled?: boolean;
};
export type HarukiMvFrameRateLimit = {
    /** The rate in effect (Application.targetFrameRate). */
    targetFrameRate: number;
    /** The game's last request, 0 when none. */
    gameFrameRate: number;
    /** The viewer's explicit limit, 0 when following the game. */
    viewerFrameRate: number;
};
/** OriginalSound phases (MusicVideoController order). */
export type HarukiMvAudioPhase = "idle" | "waitingforoutput" | "preparing" | "prepared" | "playing" | "paused" | "finished";
/** The `state` event (`getState()` and playback transitions). Audio fields come from CRI. */
export type HarukiMvPlaybackState = {
    state: "empty" | "paused" | "preparing" | "playing" | "completed";
    /** The music has ended and the exit tail plays (`finished` follows). */
    finishing: boolean;
    stageGridEnabled?: boolean;
    timeSeconds: number;
    durationSeconds: number;
    absoluteTimeSeconds: number;
    playbackStartSeconds: number;
    frameCount: number;
    targetFrameRate: number;
    screenWidth: number;
    screenHeight: number;
    virtualLiveStateIndex: number;
    /** The MV cue sheet and cue ("" without an assembled MV). */
    cueSheet: string;
    cueName: string;
    audioPhase: HarukiMvAudioPhase;
    /** CriAtomExPlayback.status of the BGM playback: "none", "prep", "playing" or "removed". */
    playbackStatus: "none" | "prep" | "playing" | "removed";
    /** The playback's audio-synced time (criAtomExPlayback_GetTimeSyncedWithAudio), -1 without one. */
    playbackTimeMs: number;
    /** The game's currentMusicTimeMs (SoundManager.GetAudioSyncedUnityTimer), -1 without a sound. */
    musicTimeMs: number;
    /** PCM frames (48 kHz) queued in the Atom output. */
    outputQueued: number;
    /** The Atom output device runs (its AudioContext is not suspended). */
    outputRunning: boolean;
    /** The Atom AudioContext waits for a user gesture. */
    outputNeedsGesture: boolean;
    /** The page volume in effect (setVolume). */
    volume: number;
};
/** Parses and checks a `state` event payload; throws on a malformed one. */
export declare function parseHarukiMvState(payload: string): HarukiMvPlaybackState;
export type HarukiMvBridge = {
    /** Loads the home and its explicitly placed Gate from original bundles. Requires setAssetBundleInfo. */
    loadMysekaiWorld(request: HarukiMysekaiWorldRequest): Promise<HarukiMysekaiState>;
    /** IDs are deduplicated in order; registered characters may enter again. Failure/cancellation requires unload. */
    /**
     * Visitors arrive through the Gate (its Timelines); with alreadyVisiting they are already staying and appear at once
     * at random positions, as when the game re-enters MySEKAI (SetupNpcVisitingAsync visitingFromGate=false).
     */
    enterMysekaiGate(characterUnitIds: number[], options?: {
        signal?: AbortSignal;
        alreadyVisiting?: boolean;
    }): Promise<HarukiMysekaiState>;
    /** Changes weather while retaining the home, Gate and visitors. Failure/cancellation requires unload. */
    setMysekaiPhenomena(phenomenaId: number, options?: HarukiMysekaiPhenomenaOptions): Promise<HarukiMysekaiState>;
    getMysekaiState(): Promise<HarukiMysekaiState>;
    /** Inspection camera; original player camera is controlled through its gestures/modes. */
    setMysekaiCamera(request: HarukiMysekaiCameraRequest): Promise<HarukiMysekaiState>;
    openMysekaiPage(screenType: number): Promise<HarukiMysekaiState>;
    inputMysekai(input: HarukiMysekaiInput): Promise<HarukiMysekaiState>;
    /** Also cancels a pending world load, Gate entry or weather change and rejects its promise. */
    unloadMysekaiWorld(): Promise<unknown>;
    /**
     * Boots a StreamingLive archive from original bundles as the game does: the StreamingLiveData, then
     * StreamingLiveUtility.GetDownloadStreamingLiveCommonAssetBundleList, the archive and the viewer's avatar.
     * Requires setAssetBundleInfo. Every bundle is requested once at load and handed to the player as a URL (bytes
     * become object URLs, kept until unloadStreamingLiveArchive): archives are fetched during playback.
     */
    loadStreamingLiveArchiveShow(request: HarukiStreamingLiveArchiveShowRequest): Promise<HarukiStreamingLiveState>;
    setStreamingLivePaused(paused: boolean): Promise<HarukiStreamingLiveState>;
    seekStreamingLive(timeSeconds: number): Promise<HarukiStreamingLiveState>;
    /** Zero-based index in sekai.rlh; a master setlist's chapterId maps to chapterId - 1. */
    selectStreamingLiveChapter(chapterIndex: number): Promise<HarukiStreamingLiveState>;
    getStreamingLiveState(): Promise<HarukiStreamingLiveState>;
    /** The option dialog path: stores VLQuality, then StreamingLiveController.OnUpdateSettings. */
    setStreamingLiveQuality(quality: HarukiStreamingLiveQuality): Promise<HarukiStreamingLiveState>;
    applyStreamingLiveInput(request: HarukiStreamingLiveInput): Promise<HarukiStreamingLiveState>;
    /** Also cancels a pending archive load and rejects its promise. */
    unloadStreamingLiveArchive(): Promise<unknown>;
    /** The version's AssetBundleInfo (decrypted MessagePack, or the ROW JSON); kept for later original loads. */
    setAssetBundleInfo(source: HarukiOriginalBytesSource): Promise<HarukiAssetBundleInfoSummary>;
    /**
     * Loads roots and their dependencies from original bundles the caller supplies. `catalogDifferences` lists
     * bundles whose size (or, with the catalogCrc tuning, CRC) differs from their AssetBundleInfo row: the game loads
     * them regardless, and so does the player.
     */
    loadOriginalBundleSet(request: HarukiOriginalBundleSetRequest): Promise<{
        bundleCount: number;
        catalogDifferences: string[];
    }>;
    /**
     * Boots an original Virtual Live as the game does (VirtualLiveBootData: pre-download, per-setlist setup, download),
     * on original bundles the caller supplies, compiles its program and loads it. Requires setAssetBundleInfo.
     */
    loadVirtualLiveShow(request: HarukiVirtualLiveShowRequest): Promise<unknown>;
    /**
     * Boots an original MV as the game does (BootAssetUtility: MVData pre-download, cut-in MVData, the music video
     * download list from the formation), on original bundles the caller supplies, then assembles it. Requires
     * setAssetBundleInfo. Resolves with the mv-ready payload.
     */
    loadMvShow(request: HarukiMvShowRequest): Promise<HarukiMvReady>;
    /** ADR 0002: a show assembled from parts (see HarukiSceneRecipe); controlled like an MV afterwards. */
    loadScene(request: HarukiSceneRequest): Promise<HarukiMvReady>;
    /** Start the loading UI before reading MVData. A new selection gets its own token. */
    beginMvLoading(loadToken: string, loadingBaseUrl: string, covered?: boolean): Promise<void>;
    reportMvDownload(loadToken: string, progress: HarukiMvDownloadProgress): void;
    cancelMvLoading(loadToken: string, replacing?: boolean): Promise<void>;
    /** Call after render settings and other preparation. Resolves when music starts. */
    finishMvLoading(loadToken: string, audioUnlocked: boolean): Promise<void>;
    /** Instantiates a prefab of the loaded original bundle set (diagnostics). */
    instantiatePrefab(request: HarukiMvPrefabRequest): Promise<unknown>;
    readMvData(request: HarukiMvAssetRequest): Promise<unknown>;
    getRenderProfile(request: HarukiMvRenderProfileRequest): Promise<HarukiMvRenderProfile>;
    /** Applies the selected output pixels and frame-rate target inside Unity. */
    applyRenderProfile(request: HarukiMvRenderProfileRequest): Promise<HarukiMvRenderProfile>;
    /**
     * The frame-rate axis alone. "game" follows the game's own requests (MV 60/120 by the render
     * profile; StreamingLive / Virtual Live quality high 60, default 30, low 30); a number is the
     * viewer's explicit limit. Resolution and quality are unchanged.
     */
    setFrameRateLimit(frameRate: "game" | number): Promise<HarukiMvFrameRateLimit>;
    setLoaderTuning(tuning: Partial<HarukiMvLoaderTuning>): Promise<HarukiMvLoaderTuning>;
    /**
     * Whether the next Virtual Live / StreamingLive load builds its crowd (the Virtual Live far audience and the
     * StreamingLive mob avatars, with their bundles). Off unless turned on; the viewer's own avatar always loads.
     */
    setCrowd(enabled: boolean): Promise<{
        enabled: boolean;
    }>;
    skipVirtualLiveState(): void;
    applyVirtualLiveInput(request: HarukiVirtualLiveInput): Promise<unknown>;
    /** Must be called from a click/tap where the browser requires sensor permission. */
    enableVirtualLiveGyro(): Promise<() => void>;
    setCutInActive(cutInOrder: number, active: boolean): void;
    /**
     * The cut-in switch (the game's CutInFlags): off skips that cut-in from its next start, on plays it from its next
     * start; one on screen finishes. Only cut-ins the load included can be turned on (HarukiMvReady.cutIns `loaded`).
     */
    setCutInEnabled(cutInOrder: number, enabled: boolean): void;
    /** Display a world-space metre grid on the current MV stage. Defaults to off. */
    setStageGrid(options: {
        enabled: boolean;
    }): Promise<HarukiMvViewerCameraState>;
    /** Repo-only viewer camera over the authored MV camera; `{ mode: "original" }` restores the game's camera. */
    setViewerCamera(camera: HarukiMvViewerCamera): Promise<HarukiMvViewerCameraState>;
    /**
     * Repo-only focus layered over every viewer camera mode (not the authored camera): the camera keeps the position
     * its mode gives and turns, eased, towards the given formation slots' characters. `null` or no slots turns it off.
     */
    setViewerFocus(focus: HarukiMvViewerFocus | null): Promise<HarukiMvViewerCameraState>;
    getViewerCameraState(): Promise<HarukiMvViewerCameraState>;
    setPaused(paused: boolean): void;
    /**
     * Page volume 0..1, like a device volume: the CRI output device's gain after every Atom session (MV, Virtual Live,
     * StreamingLive), behind the ACF MasterOut limiter, kept across sessions. The game's own volumes stay as they are.
     */
    setVolume(volume: number): void;
    seek(timeSeconds: number): void;
    retry(): void;
    getState(): void;
    disposeScene(): Promise<unknown>;
};
export type HarukiStreamingLiveViewerProfile = {
    /** Original Int64 identity, kept as a string to avoid JavaScript precision loss. */
    userId: string;
    nickName: string;
    costumeId: number;
    skinColorId: number;
    accessoryId: number;
    coordinateId: number;
    penlightId: number;
    /** Localized WORD_DEFAULT_USER_NAME text used for blocked names. */
    defaultUserName: string;
    blockedUserIds?: string[];
};
export type HarukiStreamingLiveInput = {
    kind: "move";
    direction: {
        x: number;
        y: number;
    };
} | {
    kind: "move-finish";
} | {
    kind: "emote";
    actionId: number;
} | {
    kind: "penlight-right" | "penlight-left";
    /** A positive main ID takes precedence; both IDs <= 0 selects the original off sentinel. */
    penlightColorId: number;
    subGameCharacterPenlightColorId: number;
} | {
    kind: "swing-penlights";
} | {
    kind: "time-event";
    power: number;
} | {
    kind: "stamp";
    stampId: number;
} | {
    kind: "custom-stamp";
    stampName: string;
    balloonId: number;
}
/**
 * Original GestureManager tap lock-on: send only taps released within 0.5 s. `position` is in
 * Unity screen pixels (drawing-buffer pixels, bottom-left origin); see `streamingLiveTapPosition`.
 */
 | {
    kind: "lock-on-tap";
    position: {
        x: number;
        y: number;
    };
} | {
    kind: "lock-on";
    characterId: number;
} | {
    kind: "lock-on-cancel";
}
/**
 * Original GestureManager.OnPinchScale: `zoom` is the GyroCamera zoom-rate change (pinch distance
 * change in centimetres / 5; the full range is 0..1). Also disables the tap lock-on for 0.3 s.
 * See `streamingLivePinchZoom` and `streamingLiveWheelZoom`.
 */
 | {
    kind: "zoom";
    zoom: number;
};
/** Original VLQuality: 0 high (60 fps), 1 default (30 fps, the game's default), 2 low (30 fps). */
export type HarukiStreamingLiveQuality = 0 | 1 | 2;
/** `streaming-live-layout`: normalized rectangles relative to the Unity output, top-left origin. */
export type HarukiStreamingLiveLayout = {
    timeEventButtons: {
        x: number;
        y: number;
        width: number;
        height: number;
    }[];
};
/** `streaming-live-stamp`: the original local front-view display request. */
export type HarukiStreamingLiveStamp = {
    stampName: string;
    balloonName: string;
    appearTime: number;
    scale: number;
};
export type HarukiStreamingLiveArchiveShowRequest = Pick<HarukiOriginalBundleSetRequest, "provideBundle" | "provideWebGlBundle" | "onPlan" | "signal" | "os"> & {
    archiveId: number;
    viewer: HarukiStreamingLiveViewerProfile;
    /**
     * The original master tables StreamingLive reads (streamingLiveArchives, virtualLives, configs, clientConfigs,
     * gameCharacters, gameCharacterUnits, stamps, penlightColors, subGameCharacterPenlightColors, virtualItems,
     * avatarCostumes, avatarAccessories, avatarSkinColors, avatarCoordinates, avatarMotions, penlights, character2ds):
     * an object of tables, its JSON bytes, or a URL.
     */
    masterData: HarukiOriginalBytesSource | Record<string, unknown[]>;
    chapterIndex?: number;
    startSeconds?: number;
    forceAfterEvent?: boolean;
    /** Bundles supplied by provideWebGlBundle to fetch with the set (the show's setup); the others are fetched when needed. */
    preloadBundles?: string[];
    /** [archive seconds, bundle] of the later provideWebGlBundle bundles: fetched in the background ahead of the clock and before a jump settles. */
    schedule?: [number, string][];
    /** [chapter start seconds, bundles] a jump to that chapter uses: fetched before the jump settles. */
    jumps?: [number, string[]][];
    quality?: HarukiStreamingLiveQuality;
    /** After the StreamingLiveData download and after the main download. */
    onBundles?(phase: "streaming-data" | "download", info: {
        bundleCount: number;
        skipped: string[];
        catalogDifferences: string[];
    }): void;
};
export type HarukiStreamingLiveState = {
    requestId?: string;
    archiveId: number;
    ready: boolean;
    paused: boolean;
    loading: boolean;
    finished: boolean;
    liveState: number;
    chapterIndex: number;
    timeSeconds: number;
    durationSeconds: number;
    bufferTime: number;
    quality: HarukiStreamingLiveQuality | -1;
    /** Application.targetFrameRate as currently set. */
    targetFrameRate: number;
    /** Game character ID of the lock-on target, -1 when none. */
    lockOnCharacterId: number;
    /** GyroCamera.SwipeZoomRate, 0 (widest) to 1. */
    zoomRate: number;
    header?: {
        version: string;
        baseTicks: number;
        delayTime: number;
        splitSeconds: number;
        splitFileIds: number[];
        chapterBlocks: {
            blocks: {
                enabled: boolean;
                start: number;
                end: number;
                name: string;
            }[];
        };
    } | null;
    setlist?: {
        id: number;
        seq: number;
        chapterId: number;
        name: string;
        characterIds: number[];
        virtualLiveSetlistType: string;
        musicId: number;
    }[] | null;
};
export type HarukiVirtualLiveInput = {
    operation: "state" | "rotate" | "zoom" | "recenter" | "lock" | "unlock" | "gyro" | "quality" | "move" | "warp" | "emote" | "swing" | "penlight" | "jump" | "appearance" | "names" | "item" | "throwItem" | "farItem";
    delta?: {
        x: number;
        y: number;
    };
    position?: {
        x: number;
        y: number;
        z: number;
    };
    endPosition?: {
        x: number;
        y: number;
        z: number;
    };
    itemId?: number;
    isMine?: boolean;
    appearance?: Record<string, unknown>;
    avatarId?: string;
    characterId?: number;
    motionId?: number;
    value?: number;
    enabled?: boolean;
    left?: boolean;
    color?: {
        r: number;
        g: number;
        b: number;
        a: number;
    };
    quality?: 0 | 1 | 2;
};
export declare function createHarukiMvBridge(runtime: HarukiMvRuntime): HarukiMvBridge;
/** Converts a pointer position on the canvas to Unity screen pixels (bottom-left origin). */
export declare function streamingLiveTapPosition(canvas: HTMLCanvasElement, clientX: number, clientY: number): {
    x: number;
    y: number;
};
/**
 * GestureManager.OnPinchScale converts a pinch distance change to centimetres (pixels / (dpi / 2.54))
 * and divides by 5. A CSS pixel is 1/96 inch, so the same physical pinch gives the same rate.
 */
export declare function streamingLivePinchZoom(distanceChangeCssPixels: number): number;
/**
 * Mouse wheel, as the VL host maps it (VirtualLiveCameraInput.Scroll): 0.05 per wheel step, wheel up
 * zooms in. A step is 100 pixels or 3 lines of `deltaY`.
 */
export declare function streamingLiveWheelZoom(event: Pick<WheelEvent, "deltaY" | "deltaMode">): number;
/** The bridge's SetMvViewerFocus fields; `null` or no slots turns the focus off. */
export declare const viewerFocusRequest: (focus: HarukiMvViewerFocus | null) => Record<string, unknown>;
/** Flattens a viewer camera into the bridge's SetMvViewerCamera fields; the kernel validates the ranges again. */
export declare const viewerCameraRequest: (camera: HarukiMvViewerCamera) => Record<string, unknown>;
export {};
