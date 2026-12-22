import type { HarukiRolePart } from 'alone-3d-engine'
import { loadCostumeContent } from '@/utils/haruki3d'

export type RuntimePartSlot = 'body' | 'head' | 'hair' | 'head_optional'

export interface RuntimeRoleDefaults {
    bodyCostume3dId: number
    headCostume3dId: number
    hairCostume3dId: number
}

export type RuntimePartRegistryEntry = Pick<HarukiRolePart, 'costume3dId' | 'partType' | 'status' | 'name'>

export interface RuntimeRoleData {
    defaults: RuntimeRoleDefaults
    registry: RuntimePartRegistryEntry[]
}

const roleDataCache = new Map<string, Promise<RuntimeRoleData>>()
const registryIndexCache = new WeakMap<RuntimeRoleData, Map<number, RuntimePartRegistryEntry[]>>()

/** 角色可用的部件和默认搭配，由引擎从衣装数据和资源目录表算出，不下载模型。 */
export async function loadRuntimeRoleData(characterId: number, unit: string): Promise<RuntimeRoleData> {
    const key = `${characterId}:${unit}`
    const cached = roleDataCache.get(key)
    if (cached) return cached

    const request = (async () => {
        const [content, { listRoleParts }] = await Promise.all([
            loadCostumeContent(),
            import('alone-3d-engine'),
        ])
        const { role, parts } = await listRoleParts(content, key)
        return {
            defaults: {
                bodyCostume3dId: role.bodyCostume3dId,
                headCostume3dId: role.headCostume3dId,
                hairCostume3dId: role.hairCostume3dId,
            },
            registry: parts,
        }
    })()

    roleDataCache.set(key, request)
    void request.catch(() => {
        if (roleDataCache.get(key) === request) roleDataCache.delete(key)
    })
    return request
}

export function findRuntimePart(
    roleData: RuntimeRoleData,
    costume3dId: number,
    slots: RuntimePartSlot[],
): RuntimePartRegistryEntry | undefined {
    let registryIndex = registryIndexCache.get(roleData)
    if (!registryIndex) {
        registryIndex = new Map<number, RuntimePartRegistryEntry[]>()
        for (const entry of roleData.registry) {
            const entries = registryIndex.get(entry.costume3dId)
            if (entries) entries.push(entry)
            else registryIndex.set(entry.costume3dId, [entry])
        }
        registryIndexCache.set(roleData, registryIndex)
    }

    return registryIndex.get(costume3dId)?.find(entry =>
        entry.status !== 'missing' && (slots as string[]).includes(entry.partType))
}

/**
 * 头上什么都不戴的 head 部件（未設定）。不少角色的默认 head 是自带饰品的整头模型，
 * 单独的饰品要戴在这个空头上，否则会和默认头自带的饰品叠在一起。
 */
export function bareHeadCostume3dId(roleData: RuntimeRoleData): number {
    const bare = roleData.registry.find(entry =>
        entry.status === 'empty' && entry.partType === 'head_optional')
    return bare?.costume3dId ?? roleData.defaults.headCostume3dId
}
