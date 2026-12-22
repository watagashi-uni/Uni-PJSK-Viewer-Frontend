import type { MvCastSlot } from "./data";
import type { MvTimelineRuntime } from "./timeline";
type Placement = {
    source: number;
    stencil?: number;
    visible: boolean;
    position?: {
        x: number;
        y: number;
        z: number;
    };
};
export declare function bindMvCharacterRouting(runtime: MvTimelineRuntime, cast: readonly MvCastSlot[]): {
    sourcesFor(actor: number): Map<string, number>;
    routesTo(source: number, actor: number): boolean;
    placementFor(actor: number): Placement | undefined;
};
export type MvCharacterRouting = ReturnType<typeof bindMvCharacterRouting>;
export {};
