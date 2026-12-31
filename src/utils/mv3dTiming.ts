const stages = { prepare:'资源准备', scene:'场景装配', shaders:'着色器预编译', firstFrame:'等待首帧', ready:'首次绘制完成' }
const ms = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 3600000

/** Read only named numeric fields. Older frames have no timing extension. */
export function readMvTiming(input: unknown) {
  if (!input || typeof input !== 'object') return null
  const { stage, elapsed, prepare, scene, shaders, firstFrame, download, decode } = input as Record<string, unknown>
  if (typeof stage !== 'string' || !Object.prototype.hasOwnProperty.call(stages, stage) || !ms(elapsed) ||
    !ms(prepare) || !ms(scene) || !ms(shaders) || !ms(download) || !ms(decode)) return null
  if (firstFrame !== null && !ms(firstFrame)) return null
  if ((stage === 'ready') !== (firstFrame !== null) || download > elapsed || decode > elapsed) return null
  if (Math.abs(prepare + scene + shaders + (firstFrame ?? 0) - elapsed) > 3 && stage !== 'firstFrame') return null
  return { phase: stages[stage as keyof typeof stages], elapsed, prepare, scene, shaders, firstFrame, download, decode }
}
