/**
 * مكوّنات المسارات: تربط كل صفحة بالتوجيه (فتح بطاقة السهم والتنقّل) دون أن تعرف الصفحات بالموجّه.
 * النظرة العامة وصفحة «غير موجودة» تُحمَّلان مع الحزمة الأولى؛ بقية الصفحات حِزم مستقلة تُجلب عند الطلب (router.ts).
 */
import { Link, useNavigate } from '@tanstack/react-router'
import { pathOf } from '@/components/nav'
import type { View } from '@/components/nav'
import Overview from '@/features/overview/Overview'
import { useOpenStock } from './useOpenStock'

export function OverviewPage() {
  const open = useOpenStock()
  const navigate = useNavigate()
  return <Overview onOpen={open} onNavigate={(v: View) => void navigate({ to: pathOf(v) })} />
}

export function NotFound() {
  return (
    <div className="view" style={{ padding: '48px 8px', textAlign: 'center' }}>
      <h1 style={{ fontSize: 22 }}>الصفحة غير موجودة</h1>
      <p style={{ color: 'var(--muted)' }}>الرابط غير صحيح أو لم يعد متاحًا.</p>
      <Link to="/" className="chip">العودة إلى النظرة العامة</Link>
    </div>
  )
}

/**
 * خطأ غير متوقع أثناء عرض صفحة: يبقى الهيكل (الشريط الجانبي والتنقّل) قائمًا بدل صفحة بيضاء،
 * مع إعادة المحاولة. الخطأ نفسه في وحدة التحكم للتشخيص، لا للمستخدم.
 */
export function PageError({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error)
  return (
    <div className="view" role="alert" style={{ padding: '48px 8px', textAlign: 'center' }}>
      <h1 style={{ fontSize: 22 }}>تعذّر عرض هذه الصفحة</h1>
      <p style={{ color: 'var(--muted)' }}>حدث خطأ غير متوقع. بقية المنصة تعمل؛ أعد المحاولة أو انتقل إلى صفحة أخرى.</p>
      <button className="chip" onClick={reset}>إعادة المحاولة</button>{' '}
      <Link to="/" className="chip">العودة إلى النظرة العامة</Link>
    </div>
  )
}

/** يظهر فقط إن تأخّر جلب حزمة الصفحة (شبكة بطيئة) أكثر من ثانية. */
export function PagePending() {
  return (
    <div className="view" role="status" aria-label="جارٍ تحميل الصفحة">
      <div className="chart-skeleton" style={{ height: 120 }} />
      <div className="chart-skeleton" style={{ height: 320 }} />
    </div>
  )
}
