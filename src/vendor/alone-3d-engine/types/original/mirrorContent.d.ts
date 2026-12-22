import type { HarukiCostumeShopContent } from "./originalContent";
export type MirrorContentOptions = {
    masterBaseUrl?: string;
    masterLayout?: "tables" | "characters";
    archiveBackgroundBaseUrl?: string;
};
export declare function createMirrorContent(baseUrl: string, options?: MirrorContentOptions): Promise<HarukiCostumeShopContent>;
