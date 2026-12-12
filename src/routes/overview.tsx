/**
 * مكوّنات المسارات: تربط كل صفحة بالتوجيه (فتح بطاقة السهم والتنقّل) دون أن تعرف الصفحات بالموجّه.
 * النظرة العامة وصفحة «غير موجودة» تُحمَّلان مع الحزمة الأولى؛ بقية الصفحات حِزم مستقلة تُجلب عند الطلب (router.ts).
 */
import { useEffect } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { pathOf } from '@/components/nav'
import type { View } from '@/components/nav'
import Overview from '@/features/overview/Overview'
import { useOpenStock } from './useOpenStock'
import ReportLink from '@/components/ReportLink'
import { logError } from '@/errorLog'

export function OverviewPage() {
  const open = useOpenStock()
  const navigate = useNavigate()
  return <Overview onOpen={open} onNavigate={(v: View) => void navigate({ to: pathOf(v) })} />
}

export function NotFound() {
  return (
    <div className="view page-msg">
      <h1>الصفحة غير موجودة</h1>
      <p>الرابط غير صحيح أو لم يعد متاحًا.</p>
      <Link to="/" className="chip">العودة إلى النظرة العامة</Link>{' '}
      <ReportLink className="chip">الإبلاغ عن المشكلة</ReportLink>
    </div>
  )
}

/**
 * خطأ غير متوقع أثناء عرض صفحة: يبقى الهيكل (الشريط الجانبي والتنقّل) قائمًا بدل صفحة بيضاء،
 * مع إعادة المحاولة. الخطأ نفسه في وحدة التحكم للتشخيص، لا للمستخدم.
 */
export function PageError({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    console.error(error)
    logError(error, 'route')
  }, [error])
  return (
    <div className="view page-msg" role="alert">
      <h1>تعذّر عرض هذه الصفحة</h1>
      <p>حدث خطأ غير متوقع. بقية المنصة تعمل؛ أعد المحاولة أو انتقل إلى صفحة أخرى.</p>
      <button className="chip" onClick={reset}>إعادة المحاولة</button>{' '}
      <Link to="/" className="chip">العودة إلى النظرة العامة</Link>
    </div>
  )
}

/** يظهر فقط إن تأخّر جلب حزمة الصفحة (شبكة بطيئة) أكثر من ثانية. */
export function PagePending() {
  return (
    <div className="view" role="status" aria-label="جارٍ تحميل الصفحة">
      <div className="chart-skeleton skel-sm" />
      <div className="chart-skeleton skel-lg" />
    </div>
  )
}
