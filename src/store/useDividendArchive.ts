import { useQuery } from '@tanstack/react-query'
import type { DividendEvent } from '@/data'
import { dividendArchiveQuery } from './queries'

/** أرشيف التوزيعات: الرمز ← أحداث من الأحدث للأقدم، وحالة التحميل والخطأ. */
export function useDividendArchive(): { events: Record<string, DividendEvent[]>; pending: boolean; failed: boolean } {
  const q = useQuery(dividendArchiveQuery)
  return { events: q.data?.events ?? {}, pending: q.isPending, failed: q.isError }
}
