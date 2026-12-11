// Plus difficulty levels (e.g. "26+"): `playLevel` stays an integer and a separate
// `isPlus` flag marks the harder end of that level. Older master data has no flag.

export interface PlayLevelLike {
    playLevel: number
    isPlus?: boolean | null
}

/** Display text: "26" or "26+". */
export function formatPlayLevel(level: number | string | null | undefined, isPlus?: boolean | null): string {
    if (level === null || level === undefined || level === '') return ''
    return isPlus === true ? `${level}+` : String(level)
}

export function formatDifficultyLevel(difficulty: PlayLevelLike | null | undefined): string {
    if (!difficulty) return ''
    return formatPlayLevel(difficulty.playLevel, difficulty.isPlus)
}

/** Sort key so that N < N+ < N+1. */
export function playLevelSortKey(level: number | null | undefined, isPlus?: boolean | null): number {
    if (level === null || level === undefined) return 0
    return level + (isPlus === true ? 0.5 : 0)
}
