import type { RuntimeCombinedCharacterAsset } from "../runtime/runtimeTypes";
import { type CustomPartSelection, type PartPackageSet, type PartRegistryEntry, type PartRuntimePackage } from "./runtimePartComposer";
export type CustomWardrobeControllerOptions = {
    loadPartRuntime?: (entry: PartRegistryEntry) => Promise<PartRuntimePackage | null>;
};
export declare class CustomWardrobeController {
    private readonly options;
    private partSet;
    private selection;
    private activeRoleId;
    private combined;
    constructor(options: CustomWardrobeControllerOptions);
    loadPartPackageSet(partSet: PartPackageSet): void;
    getPartPackageSet(): PartPackageSet | null;
    getCustomSelection(): CustomPartSelection | null;
    getActiveRoleId(): string | null;
    selectRole(characterId: number, unit: string | null): void;
    getCombinedCharacter(): RuntimeCombinedCharacterAsset | null;
    setCustomSelection(selection: CustomPartSelection, isLatest?: () => boolean): Promise<RuntimeCombinedCharacterAsset>;
    private resolveHeadSource;
    private assertSameActiveCharacter;
    private ensureSelectionPackages;
    private findRegistryEntry;
    private compose;
}
