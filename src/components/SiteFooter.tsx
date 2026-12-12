import { Link } from '@tanstack/react-router'
import ReportLink from './ReportLink'

/** تذييل كل الصفحات: يبقى رابط الشروط متاحًا بعد إخفاء التنويه، وعلى الجوال حيث لا شريط جانبي. */
export default function SiteFooter() {
  return (
    <footer className="site-foot">
      <span>منصة معلوماتية — لا توصية بالشراء أو البيع</span>
      <Link to="/terms">الشروط وإخلاء المسؤولية</Link>
      <ReportLink>الإبلاغ عن مشكلة أو خطأ في البيانات</ReportLink>
    </footer>
  )
}
