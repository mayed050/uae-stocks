import { BriefcaseBusiness } from 'lucide-react'
import type { Stock } from '@/data'
import Avatar from '@/components/Avatar'

/** ترويسة تفاصيل السهم المختار: الاسم والرمز والسعر وشارة التغير اليومي. */
export default function StockDetailHeader({
  stock,
  inPortfolio,
  onOpen,
}: {
  stock: Stock
  inPortfolio: boolean
  onOpen: (s: Stock) => void
}) {
  // التغير الحقيقي من آخر جلسة؛ والتغير بالدرهم مشتق منه
  const chg = stock.change ?? null
  const diff = chg != null && stock.price != null ? stock.price - stock.price / (1 + chg / 100) : null
  return (
    <div className="fdh">
      <button
        type="button"
        className="fdh-id cell-btn"
        onClick={() => onOpen(stock)}
        title="اضغط لمشاهدة التفاصيل الكاملة والتحليل الشامل للسهم"
      >
        <Avatar sym={stock.sym} size={42} />
        <div>
          <div className="fdh-title">
            <h2 className="fdh-name">{stock.name.split('—')[0]}</h2>
            <span className="fdh-sym">
              {stock.sym}
            </span>
            {inPortfolio && <span title="في محفظتك" className="fdh-pf"><BriefcaseBusiness size={15} className="ico" aria-hidden /></span>}
          </div>
          <p className="fdh-sub">
            شركة مساهمة عامة مدرجة في {stock.ex === 'DFM' ? 'سوق دبي المالي' : 'سوق أبوظبي للأوراق المالية'}
          </p>
        </div>
      </button>

      <div className="fdh-price">
        <span className="fdh-price-n">
          {stock.price?.toFixed(3)} <span className="fdh-cur">د.إ</span>
        </span>
        {chg != null && diff != null ? (
          <div className={`detail-header-price-badge ${chg > 0 ? 'up' : chg < 0 ? 'down' : ''}`} dir="ltr">
            {chg > 0 ? '▲' : chg < 0 ? '▼' : ''} {Math.abs(diff).toFixed(3)} ({chg > 0 ? '+' : ''}{chg.toFixed(2)}%)
          </div>
        ) : (
          <div className="detail-header-price-badge">التغير غير متوفر</div>
        )}
        {stock.asof && <span className="fdh-asof">جلسة {new Date(`${stock.asof}T00:00:00`).toLocaleDateString('ar-AE', { day: 'numeric', month: 'long' })}</span>}
      </div>
    </div>
  )
}
