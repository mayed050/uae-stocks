import { useState, useMemo } from 'react'
import type { Stock } from '@/data'
import Avatar from '@/components/Avatar'

/** العمود الأيمن: تبويبا السوقين + البحث + قائمة الأسهم القابلة للتمرير. حالة السوق والبحث داخلية. */
export default function StockListPanel({
  stocks,
  selectedSym,
  onSelect,
}: {
  stocks: Stock[]
  selectedSym: string
  onSelect: (sym: string) => void
}) {
  // السوق النشط يتبع السهم المختار (رابط مباشر لسهم من أبوظبي يفتح قائمة أبوظبي)
  const [activeMarket, setActiveMarket] = useState<'DFM' | 'ADX'>(() => stocks.find((s) => s.sym === selectedSym)?.ex ?? 'DFM')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // تصفية الأسهم المعروضة بناءً على السوق والبحث
  const filteredStocks = useMemo(() => {
    return stocks.filter(st => {
      const matchMarket = st.ex === activeMarket
      const matchSearch = st.sym.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          st.name.includes(searchQuery)
      return matchMarket && matchSearch
    })
  }, [stocks, activeMarket, searchQuery])

  // تبديل السوق وإعادة ضبط السهم الافتراضي لأول سهم في السوق الجديد
  const handleMarketChange = (market: 'DFM' | 'ADX') => {
    setActiveMarket(market)
    const firstOfMarket = stocks.find(st => st.ex === market)
    if (firstOfMarket) {
      onSelect(firstOfMarket.sym)
    }
  }

  return (
    <div className="financials-list-panel">
      {/* تبويبات السوقين دبي وأبوظبي */}
      <div className="market-pill-container">
        <button
          onClick={() => handleMarketChange('DFM')}
          className={`market-pill-btn ${activeMarket === 'DFM' ? 'active' : ''}`}
        >
          سوق دبي المالي
        </button>
        <button
          onClick={() => handleMarketChange('ADX')}
          className={`market-pill-btn ${activeMarket === 'ADX' ? 'active' : ''}`}
        >
          سوق أبوظبي
        </button>
      </div>

      {/* مربع البحث الذكي */}
      <input
        type="text"
        className="search-input"
        aria-label="ابحث في قائمة الأسهم بالرمز أو اسم الشركة"
        placeholder="بحث في الرمز أو اسم الشركة..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {/* قائمة الأسهم القابلة للتمرير */}
      <div className="stock-scroll-list" tabIndex={0} aria-label="قائمة الأسهم (قابلة للتمرير)">
        {filteredStocks.map((stock) => {
          const isActive = stock.sym.toUpperCase() === selectedSym.toUpperCase()
          const chg = stock.change ?? null

          return (
            <button
              type="button"
              key={stock.sym}
              onClick={() => onSelect(stock.sym)}
              className={`stock-list-row cell-btn ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'true' : undefined}
            >
              <Avatar sym={stock.sym} size={28} />
              <div className="fsl-id">
                <span className="fsl-sym">{stock.sym}</span>
                <span className="fsl-name">{stock.name.split('—')[0]}</span>
              </div>
              <div className="fsl-q">
                <span className="fsl-price">{stock.price?.toFixed(2)}</span>
                {/* السمة dir لا خاصية direction: الأخيرة لا تعزل نصًا داخل عنصر سطري فتنتقل الإشارة إلى طرفه */}
                <span dir="ltr" className={'fsl-chg' + (chg == null || chg === 0 ? '' : chg > 0 ? ' up' : ' down')}>
                  {chg == null ? '—' : `${chg > 0 ? '+' : ''}${chg.toFixed(2)}%`}
                </span>
              </div>
            </button>
          )
        })}

        {filteredStocks.length === 0 && (
          <div className="fsl-empty">لا توجد أسهم تطابق البحث.</div>
        )}
      </div>
    </div>
  )
}
