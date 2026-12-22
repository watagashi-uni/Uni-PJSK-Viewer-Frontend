import type { RuntimeCombinedCharacterAsset } from "./runtimeTypes";
import { CustomWardrobeController } from "../parts/customWardrobeController";
import type { CustomPartSelection, PartPackageSet, PartRegistryEntry, RuntimeRole } from "../parts/runtimePartComposer";
import type { OriginalPartProvider } from "../original/originalPartProvider";
export type RuntimePackageLoadResult = {
    combinedCharacter: RuntimeCombinedCharacterAsset | null;
    partSet: PartPackageSet;
    wardrobe: CustomWardrobeController;
};
export type RuntimePackageLoadOptions = {
    deferDefaultSelection?: boolean;
    roleId: string;
};
export declare function loadRuntimePackage(provider: OriginalPartProvider, options: RuntimePackageLoadOptions): Promise<RuntimePackageLoadResult>;
export declare function roleDefaultSelection(role: RuntimeRole): CustomPartSelection;
export declare function loadPartRuntimePackage(provider: OriginalPartProvider, partSet: PartPackageSet, entry: PartRegistryEntry): Promise<import("../internal").PartRuntimePackage>;
