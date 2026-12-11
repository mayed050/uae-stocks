import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useStocks } from '@/store'

/** لقطة لوقت تركيب المكوّن (تُؤخذ مرة واحدة) لتفادي استدعاء Date.now أثناء الـ render. */
function useMountTime(): number {
  const [t] = useState(() => Date.now())
  return t
}

/**
 * ترويسة صفحة موحّدة: عنوان + وصف + شارة «آخر تحديث» تلقائية (من بيانات المتجر).
 * توحّد مقاسات العناوين وتُظهر حداثة البيانات في كل الصفحات.
 */
export default function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const { lastUpdated, loading } = useStocks()
  // لقطة زمنية تُؤخذ مرة واحدة عند التركيب (Date.now دالة غير نقية لا تُستدعى أثناء الـ render).
  const mountNow = useMountTime()
  const days = lastUpdated ? Math.floor((mountNow - new Date(lastUpdated).getTime()) / 86400000) : null
  const stale = days !== null && days > 3 // أكثر من 3 أيام (يستوعب عطلة نهاية الأسبوع)
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {(children || lastUpdated) && (
        <p>
          {children}
          {lastUpdated && (
            <span className="updated"> · آخر تحديث: {new Date(lastUpdated).toLocaleDateString('ar-AE', { dateStyle: 'medium' })}</span>
          )}
          {loading && (
            <span className="refreshing" role="status"> · جارٍ جلب أحدث البيانات…</span>
          )}
          {stale && (
            <span
              title={`لم تُحدَّث البيانات منذ ${days} يومًا — قد تكون قديمة. تحقّق من مهمة التحديث اليومي.`}
              style={{
                marginInlineStart: 8,
                fontSize: 11.5,
                fontWeight: 800,
                color: 'var(--warn)',
                background: 'color-mix(in srgb, var(--warn) 12%, transparent)',
                border: '1px solid color-mix(in srgb, var(--warn) 40%, transparent)',
                borderRadius: 999,
                padding: '2px 9px',
              }}
            >
              <TriangleAlert size={12} className="ico" aria-hidden /> بيانات قديمة ({days} يوم)
            </span>
          )}
        </p>
      )}
    </div>
  )
}
