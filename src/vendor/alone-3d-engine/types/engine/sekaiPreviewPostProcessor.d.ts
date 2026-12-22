export declare const sekaiPreviewPostProcessDefaults: {
    readonly maxOutputSize: 1024;
    readonly enabled: false;
};
/**
 * The canvas pixel ratio of the game's render height: the backing buffer is 1024 pixels high (the CostumeShop
 * RenderTexture), as wide as the canvas aspect asks, up to 2048; the browser then scales it to the canvas like the
 * game's RawImage. The device pixel ratio does not enter, as in the game.
 */
export declare function resolveSekaiPreviewPixelRatio(width: number, height: number, _requestedPixelRatio?: number): number;
