import { Search, X, Table2, LayoutGrid, BriefcaseBusiness, Plus, ListFilter, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import type { Stock } from '@/data'
import { useStocks, usePortfolio } from '@/store'
import { parseYield, parseAmount } from '@/format'
import Avatar from '@/components/Avatar'
import { getDailyData } from '@/market'

const f2 = (n: number | null) => (n == null ? '—' : n.toFixed(2))

/** «شركة مطابقة»، «شركتان مطابقتان»، «5 شركات مطابقة»، «19 شركة مطابقة» — صيغة العدد العربية. */
function companiesWord(n: number): string {
  if (n === 1) return 'شركة مطابقة'
  if (n === 2) return 'شركتان مطابقتان'
  return n <= 10 ? `${n} شركات مطابقة` : `${n} شركة مطابقة`
}
import { cell } from '@/components/ui/cell'
import StatCard from '@/components/ui/StatCard'
import PageHeader from '@/components/ui/PageHeader'
import { SECTOR_TITLES, mapDFMSectorToDb } from '@/data/sectors'
import ScreenerGrid from './ScreenerGrid'
import ScreenerCards from './ScreenerCards'
import { useMediaQuery } from '@/useMediaQuery'
import type { DisplayMode, ScreenerSearch, SortKey } from '@/search'
import { readPref, writePref } from '@/storage'
import './screener.css'

/** صنف لون الاتجاه اليومي: ارتفاع أو انخفاض أو ثبات. */
const dirClass = (d: { isFlat: boolean; isUp: boolean }) => (d.isFlat ? 'flat' : d.isUp ? 'up' : 'down')

const defaultDir = (k: SortKey): 1 | -1 => (k === 'name' ? 1 : -1)

function savedDisplayMode(): DisplayMode {
  try {
    const saved = readPref('screener_display_mode')
    return saved === 'sectors' ? 'sectors' : 'list'
  } catch {
    return 'list'
  }
}

export default function Screener({ onOpen }: { onOpen: (s: Stock) => void }) {
  const { stocks: DATA } = useStocks()
  const { isInPortfolio, togglePortfolioStock } = usePortfolio()
  // الفلاتر والترتيب ووضع العرض محفوظة في الرابط (?q=&ex=&cat=&sector=&sort=&dir=&view=) فتُشارَك كما هي
  const search = useSearch({ from: '/screener' })
  const navigate = useNavigate({ from: '/screener' })
  const update = (patch: ScreenerSearch) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const ex = search.ex ?? 'all'
  const cat = search.cat ?? 'all'
  const sector = search.sector ?? 'all'
  const sort = search.sort ?? 'mcap'
  const dir: 1 | -1 = search.dir ? (search.dir === 'asc' ? 1 : -1) : defaultDir(sort)
  const displayMode = search.view ?? savedDisplayMode()
  // الجوال: الفلاتر مطويّة خلف زر (البحث ظاهر دائمًا)، والنتائج بطاقات بدل الجدول العريض
  const compact = useMediaQuery('(max-width: 700px)')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeFilters = [search.ex, search.cat, search.cov, search.sector].filter(Boolean).length
  const setSort = (k: SortKey, desc: boolean) =>
    update({
      sort: k === 'mcap' ? undefined : k,
      dir: (desc ? -1 : 1) === defaultDir(k) ? undefined : desc ? 'desc' : 'asc',
    })

  // نص البحث محلي للكتابة السلسة، ويُنسخ إلى الرابط بعد توقّف الكتابة
  const [q, setQ] = useState(() => search.q ?? '')
  useEffect(() => {
    const term = q.trim()
    if (term === (search.q ?? '')) return
    const t = setTimeout(() => update({ q: term || undefined }), 300)
    return () => clearTimeout(t)
  })

  const changeDisplayMode = (mode: DisplayMode) => {
    update({ view: mode })
    try {
      writePref('screener_display_mode', mode)
    } catch {
      /* التخزين غير متاح */
    }
  }



  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const list = DATA.filter((s) => {
      if (ex !== 'all' && s.ex !== ex) return false
      if (cat !== 'all' && s.cat !== cat) return false
      if (search.cov === 'curated' && s.auto) return false
      if (sector !== 'all') {
        const allowedSectors = mapDFMSectorToDb(sector)
        if (!allowedSectors.includes(s.sector)) return false
      }
      if (term && !(s.name + ' ' + s.sym + ' ' + s.sector).toLowerCase().includes(term)) return false
      return true
    })
    const val = (s: Stock): number | string => {
      switch (sort) {
        case 'name': return s.name
        case 'price': return s.price ?? -1
        case 'change': return s.change ?? -Infinity
        case 'pe': return s.pe ?? Number.MAX_SAFE_INTEGER
        case 'yield': return parseYield(s.div.yld) ?? -1
        case 'mcap': return parseAmount(s.mcap) ?? -1
      }
    }
    return [...list].sort((a, b) => {
      const av = val(a), bv = val(b)
      if (typeof av === 'string' || typeof bv === 'string')
        return String(av).localeCompare(String(bv), 'ar') * dir
      return (av - bv) * dir
    })
  }, [DATA, q, ex, cat, sector, sort, dir, search.cov])

  const sectorGroups = useMemo(() => {
    const groups: { title: string; stocks: Stock[] }[] = []
    
    SECTOR_TITLES.forEach(title => {
      const allowedSectors = mapDFMSectorToDb(title)
      const sectorStocks = rows.filter(s => allowedSectors.includes(s.sector))
      if (sectorStocks.length > 0) {
        groups.push({ title, stocks: sectorStocks })
      }
    })

    const matchedSymbols = new Set(groups.flatMap(g => g.stocks.map(s => s.sym)))
    const unmatchedStocks = rows.filter(s => !matchedSymbols.has(s.sym))
    if (unmatchedStocks.length > 0) {
      groups.push({ title: 'قطاعات أخرى متنوعة', stocks: unmatchedStocks })
    }

    return groups
  }, [rows])


  // ملخّص حيّ للنتائج المطابقة للفلتر الحالي (يتحدّث تلقائياً)
  const summary = useMemo(() => {
    const yields = rows.map((s) => parseYield(s.div.yld)).filter((x): x is number => x !== null)
    const avgYield = yields.length ? yields.reduce((a, b) => a + b, 0) / yields.length : 0
    const dfm = rows.filter((s) => s.ex === 'DFM').length
    const adx = rows.filter((s) => s.ex === 'ADX').length
    const secMap = new Map<string, number>()
    rows.forEach((s) => secMap.set(s.sector, (secMap.get(s.sector) ?? 0) + 1))
    const topSectors = [...secMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
    return { avgYield, dfm, adx, topSectors }
  }, [rows])
  const maxSectorCount = Math.max(1, ...summary.topSectors.map((s) => s.count))


  return (
    <div className="view">
      <PageHeader title="مستكشف الأسهم">
        عرض <b className="scr-count">{rows.length}</b> من {DATA.length} سهمًا مطابقًا للفلتر — اضغط أي صف للتفاصيل الكاملة
      </PageHeader>

      <div className="screener-layout">
        {/* الفلاتر والجدول: العرض كاملًا كي لا تُقصّ أعمدة الجدول */}
        <div className="screener-main">
          
          <div className={'controls' + (filtersOpen ? ' filters-open' : '')}>
            <div className="search">
              <Search size={16} className="ico" aria-hidden />
              <input aria-label="ابحث في الأسهم بالاسم أو الرمز أو القطاع" placeholder="ابحث بالاسم أو الرمز أو القطاع…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button className="chip filters-toggle" aria-expanded={filtersOpen} aria-controls="scr-filters" onClick={() => setFiltersOpen((o) => !o)}>
              <SlidersHorizontal size={14} className="ico" aria-hidden /> الفلاتر{activeFilters ? ` (${activeFilters})` : ''}
            </button>
            <div className="filter-groups" id="scr-filters">
              <div className="chips">
                {([['all', 'كل الأسواق'], ['DFM', 'دبي'], ['ADX', 'أبوظبي']] as const).map(([v, l]) => (
                  <button key={v} className="chip" aria-pressed={ex === v} onClick={() => update({ ex: v === 'all' ? undefined : v })}>{l}</button>
                ))}
              </div>
              <div className="chips">
                {([['all', 'كل الأسهم'], ['curated', 'المُراجَعة يدويًا']] as const).map(([v, l]) => (
                  <button key={v} className="chip" aria-pressed={(search.cov ?? 'all') === v} onClick={() => update({ cov: v === 'all' ? undefined : v })}
                    title={v === 'curated' ? 'الأسهم ذات البيانات المنسّقة يدويًا (التوزيعات والأساسيات)' : 'كامل أسهم السوقين، ومنها المضافة آليًا'}>{l}</button>
                ))}
              </div>
              <div className="chips">
                {([['all', 'كل التصنيفات'], ['income', 'دخل مستقر'], ['growth', 'نمو'], ['risk', 'مخاطر أعلى']] as const).map(([v, l]) => (
                  <button key={v} className="chip" aria-pressed={cat === v} onClick={() => update({ cat: v === 'all' ? undefined : v })}>{l}</button>
                ))}
              </div>
              {sector !== 'all' && (
                <button className="chip scr-clear" onClick={() => update({ sector: undefined })}>
                  إلغاء فلتر القطاع: {sector} <X size={13} className="ico" aria-hidden />
                </button>
              )}
            
              {/* زر التبديل الفاخر لطريقة العرض */}
              <div className="o-toggle-container scr-toggle" role="group" aria-label="طريقة العرض">
                <button 
                  className={'o-toggle-btn' + (displayMode === 'list' ? ' active' : '')} 
                  onClick={() => changeDisplayMode('list')}
                  aria-pressed={displayMode === 'list'}
                >
                  <Table2 size={14} className="ico" aria-hidden /> جدول موحد
                </button>
                <button 
                  className={'o-toggle-btn' + (displayMode === 'sectors' ? ' active' : '')} 
                  onClick={() => changeDisplayMode('sectors')}
                  aria-pressed={displayMode === 'sectors'}
                >
                  <LayoutGrid size={14} className="ico" aria-hidden /> حسب القطاعات
                </button>
              </div>
            </div>
          </div>

          {displayMode === 'list' && compact ? (
            <ScreenerCards rows={rows} sort={sort} desc={dir === -1} onOpen={onOpen} onSort={setSort} />
          ) : displayMode === 'list' ? (
            <ScreenerGrid rows={rows} sort={sort} desc={dir === -1} onOpen={onOpen} onSort={setSort} />
          ) : (
            <div className="scr-groups">
              {sectorGroups.map(group => (
                <div key={group.title} className="panel scr-group">
                  <div className="scr-group-head">
                    <h3 className="scr-group-h">
                      <span className="scr-group-mark" aria-hidden />
                      {group.title}
                      <span className="scr-group-n">({companiesWord(group.stocks.length)})</span>
                    </h3>
                  </div>
                  <div className="tablewrap">
                    <table className="screener scr-group-table">
                      <thead>
                        <tr>
                          <th>اسم الشركة</th>
                          <th className="scr-range-th">المدى اليومي (أدنى/أعلى)</th>
                          <th>آخر سعر</th>
                          <th>التغير</th>
                          <th>التغير (%)</th>
                          <th>حجم التداول (سهم)</th>
                          <th title="الحجم × سعر الإغلاق — المصدر لا يوفّر القيمة الفعلية">قيمة التداول (تقريبية)</th>
                          <th>الإغلاق السابق</th>
                          <th>سعر الفتح</th>
                          <th>الأعلى</th>
                          <th>الأدنى</th>
                          <th className="al-c">المحفظة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.stocks.map(s => {
                          const d = getDailyData(s)
                          // موضع السعر بين أدنى اليوم وأعلاه — يُرسم فقط إن توفّر المدى الحقيقي
                          const range = d.high != null && d.low != null && s.price != null && d.high > d.low ? { high: d.high, low: d.low, at: ((s.price - d.low) / (d.high - d.low)) * 100 } : null
                          return (
                            <tr key={s.sym} onClick={() => onOpen(s)} className="rowlink">
                              <td>
                                <button type="button" className="cellname cell-btn" onClick={(e) => { e.stopPropagation(); onOpen(s) }}>
                                  <Avatar sym={s.sym} size={28} />
                                  <span>
                                    <span className="cn-name">{s.name.split('—')[0]}</span>
                                    <span className="cn-sym">{s.sym} <span className={'exch scr-exch ex-' + s.ex}>{s.ex}</span></span>
                                  </span>
                                </button>
                              </td>
                              <td onClick={(e) => e.stopPropagation()} className="scr-range-td">
                                {range ? (
                                <div className="scr-range">
                                  <span className="scr-range-v">{range.low.toFixed(2)}</span>
                                  <div className="scr-range-track" title={`أعلى سعر اليوم: ${range.high.toFixed(2)} — أدنى سعر اليوم: ${range.low.toFixed(2)}`}>
                                    <div className={'scr-range-dot ' + dirClass(d)} style={{ left: `${Math.min(100, Math.max(0, range.at))}%` }} />
                                  </div>
                                  <span className="scr-range-v">{range.high.toFixed(2)}</span>
                                </div>
                                ) : '—'}
                              </td>
                              <td className="scr-fw7">{cell(s.price !== null ? s.price.toFixed(2) : null)}</td>
                              <td className={'scr-chg ' + dirClass(d)}>
                                {d.change == null ? '—' : d.isFlat ? '0.00' : `${d.isUp ? '▲ +' : '▼ '}${Math.abs(d.change).toFixed(2)}`}
                              </td>
                              <td className={'scr-chg ' + dirClass(d)}>
                                {d.pct}
                              </td>
                              <td>{d.volume == null ? '—' : d.volume.toLocaleString('en-US')}</td>
                              <td>{d.value == null ? '—' : `${Math.round(d.value).toLocaleString('en-US')} د.إ`}</td>
                              <td>{f2(d.prevClose)}</td>
                              <td>{f2(d.open)}</td>
                              <td className="up">{f2(d.high)}</td>
                              <td className="down">{f2(d.low)}</td>
                              <td onClick={(e) => e.stopPropagation()} className="al-c">
                                <button 
                                  onClick={() => togglePortfolioStock(s.sym)}
                                  className="scr-pf-btn"
                                  aria-label={isInPortfolio(s.sym) ? `إزالة ${s.sym} من المحفظة` : `إضافة ${s.sym} إلى المحفظة`}
                                  aria-pressed={isInPortfolio(s.sym)}
                                  title={isInPortfolio(s.sym) ? 'إزالة من المحفظة' : 'إضافة إلى المحفظة +'}
                                >
                                  {isInPortfolio(s.sym) ? <BriefcaseBusiness size={16} color="var(--brand)" aria-hidden /> : <Plus size={16} aria-hidden />}
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {rows.length === 0 && <div className="empty">لا توجد نتائج مطابقة.</div>}
        </div>

        {/* ملخّص حيّ للنتائج المطابقة: شريط أفقي فوق الجدول، وعمود جانبي على الشاشات العريضة جدًا فقط */}
        <aside className="o-widget screener-summary" aria-label="ملخّص النتائج">
          <h4 className="o-widget-h"><ListFilter size={16} className="ico" aria-hidden /> ملخّص النتائج</h4>
          <div className="scr-summary">
            <div className="stats scr-sum-stats">
              <StatCard color="var(--brand)" value={rows.length} label="أسهم مطابقة" />
              <StatCard color="var(--good)" value={`${summary.avgYield.toFixed(2)}%`} label="متوسط العائد" />
            </div>

            <div className="scr-sum-ex">
              <div className="o-index-item">
                <span className="scr-ex-l">سوق دبي (DFM)</span>
                <b className="scr-ex-n scr-ex-dfm">{summary.dfm}</b>
              </div>
              <div className="o-index-item">
                <span className="scr-ex-l">سوق أبوظبي (ADX)</span>
                <b className="scr-ex-n scr-ex-adx">{summary.adx}</b>
              </div>
            </div>

            {summary.topSectors.length > 0 && (
              <div className="scr-sum-sectors">
                <div className="scr-sec-h">التوزيع القطاعي</div>
                <div className="scr-sec-list">
                  {summary.topSectors.map((s) => (
                    <div key={s.name} className="scr-sec-row">
                      <span className="scr-sec-name">{s.name}</span>
                      <div className="scr-sec-track">
                        <div className="scr-sec-bar" style={{ width: `${(s.count / maxSectorCount) * 100}%` }} />
                      </div>
                      <b className="scr-sec-n">{s.count}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
