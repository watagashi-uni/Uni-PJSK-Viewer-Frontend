import { useWebAccountStore } from '@/stores/webAccount'
import { accountPicture } from '@/utils/accountApi'

let kept: { id: number; url: string } | null = null

/** The account's picture, fetched once for each account. Null while nobody is signed in or it cannot be had. */
export function useAccountPicture() {
  const account = useWebAccountStore()
  return async (): Promise<{ id: number; url: string } | null> => {
    const id = account.status === 'out' ? 0 : account.accountId || account.link?.id || 0
    if (!account.supported || !id) return null
    if (kept?.id !== id) kept = await accountPicture().catch(() => null)
    return kept?.id === id ? kept : null
  }
}

const WAIT_MS = 4000

/** For chart images: the same picture, without letting a slow answer hold up the image. */
export function useChartCover() {
  const picture = useAccountPicture()
  return async (): Promise<string | null> => {
    const late = new Promise<null>((resolve) => setTimeout(resolve, WAIT_MS, null))
    return (await Promise.race([picture(), late]))?.url ?? null
  }
}
