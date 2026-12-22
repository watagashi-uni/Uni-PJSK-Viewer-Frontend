export type Vec3 = {
    x: number;
    y: number;
    z: number;
};
export type PreviewLightState = {
    x: number;
    y: number;
    z: number;
    intensity: number;
    ambient: number;
    shadowThreshold: number;
    shadowWeight: number;
    characterAmbient: number;
    rimColorAlpha: number;
    rimRange: number;
    rimEdgeSmoothness: number;
    rimEmission: number;
    rimLightInfluence: number;
    rimShadowSharpness: number;
};
export declare const sekaiCostumeShopDirectionalLightRotationDegrees: Vec3;
export declare const sekaiCostumeShopDirectionalLightDirection: Vec3;
export declare const sekaiCostumeShopRimLightDirection: Vec3;
export declare const sekaiCostumeShopControllerDefaults: {
    readonly ambientColor: {
        readonly r: 0.5;
        readonly g: 0.5;
        readonly b: 0.5;
    };
    readonly ambientIntensity: 1;
    readonly specularColor: {
        readonly r: 1;
        readonly g: 1;
        readonly b: 1;
    };
    readonly specularIntensity: 1;
    readonly rimColor: {
        readonly r: 0.5;
        readonly g: 0.5;
        readonly b: 0.5;
    };
    readonly rimColorAlpha: 1;
    readonly rimRange: 7;
    readonly rimEdgeSmoothness: 0.0010000000474974513;
    readonly rimEmission: 0;
    readonly rimLightInfluence: 1;
    readonly shadowRimColor: {
        readonly r: 0;
        readonly g: 0;
        readonly b: 0;
    };
    readonly rimShadowSharpness: 0.5;
};
export declare const previewLightDirectionFit: Vec3;
export declare const previewShadowThresholdFit = 0.40625;
export declare const previewLightDefaults: PreviewLightState;
