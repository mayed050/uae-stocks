import { X, RefreshCw, PenLine, BriefcaseBusiness, ChartCandlestick, AlarmClock, Info, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Stock } from '../data'
import { CAT_LABEL } from '../data'
import { upcoming, isAlert, isStale, sessionDate } from '../lib'
import { parseGrowth, symColor } from '../format'
import Avatar from './Avatar'
import Snowflake from './Snowflake'
import { usePortfolio, useHistory, useUiStore, useStocks, useFinancials, useDividendArchive } from '../store'
import { periodSeries } from '@/market'
import type { Timeframe } from '@/market'
import PriceChart from './PriceChart'
import CalendarSubscribe from './CalendarSubscribe'
import { NA } from '@/constants/ui'
import { cell as v } from '@/components/ui/cell'
import { dividendHealth, derivedLastEnt, FACTOR_LABEL } from '@/dividendHealth'
import { Link } from '@tanstack/react-router'
import { HealthBadge, ScoreMeter, FactorValue } from '@/features/sustainability/parts'

function Row({ k, val }: { k: string; val: React.ReactNode }) {
  return (
    <div className="drow">
      <span className="k">{k}</span>
      <span className="val">{val}</span>
    </div>
  )
}

/** علامة «آلي — يلزم التحقق» بجانب قيمة ملأها خط البيانات من TradingView ولم تُراجَع بعد. */
function AutoMark({ asof }: { asof: string }) {
  return (
    <span className="auto-mark" title={`أضيفت آليًا من TradingView بتاريخ ${asof} — تحقّق من الإفصاح الرسمي للشركة`}>
      آلي · يلزم التحقق
    </span>
  )
}

function readTheme(): 'dark' | 'light' {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

const TF_LABEL: Record<'1M' | '3M' | '6M' | '1Y', string> = { '1M': 'شهر', '3M': '3 أشهر', '6M': '6 أشهر', '1Y': 'سنة' }

export default function StockDetail({ item, onClose }: { item: Stock; onClose: () => void }) {
  const { isInPortfolio, togglePortfolioStock } = usePortfolio()
  const added = isInPortfolio(item.sym)
  const { stocks } = useStocks()
  const session = sessionDate(stocks)
  const stale = isStale(item, session)
  const auto = item.div.auto
  const dv = (key: keyof typeof item.div, x: string | null | undefined) => (
    <>
      {v(x)}
      {auto?.fields.includes(key) && <AutoMark asof={auto.asof} />}
    </>
  )
  const { fin, pending: finPending } = useFinancials(item.sym)
  const health = useMemo(() => dividendHealth(item, fin), [item, fin])
  const ledDerived = derivedLastEnt(item)
  const { events: archive, pending: archivePending } = useDividendArchive()
  const past = archive[item.sym] ?? []
  const { history: histMap, pending: histPending } = useHistory()
  const [tfSel, setTfSel] = useState<Extract<Timeframe, '1M' | '3M' | '6M' | '1Y'>>('1Y')
  const [showTv, setShowTv] = useState(false)
  const series = useMemo(
    () => periodSeries(histMap[item.sym] ?? [], tfSel, { price: item.price, asof: item.asof }),
    [histMap, item, tfSel],
  )
  const closeRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  // تتبّع السمة لحظياً ليُحدَّث مخطّط TradingView عند التبديل بين الفاتح والداكن
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readTheme())
  useEffect(() => {
    const el = document.documentElement
    const obs = new MutationObserver(() => setTheme(readTheme()))
    obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  // أحدث دالة إغلاق دون إعادة تشغيل التأثير (فلا يقفز التركيز عند كل رسم)
  const closeLatest = useRef(onClose)
  useEffect(() => {
    closeLatest.current = onClose
  })

  // Escape للإغلاق، حبس التركيز داخل النافذة (Tab/Shift+Tab)، قفل تمرير الخلفية،
  // تركيز مبدئي على زر الإغلاق، وإعادة التركيز لعنصر الفتح عند الإغلاق
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKey = (e: KeyboardEvent) => {
      if (useUiStore.getState().paletteOpen) return // لوحة البحث فوق النافذة تعالج مفاتيحها
      if (e.key === 'Escape') {
        closeLatest.current()
        return
      }
      if (e.key !== 'Tab' || !modalRef.current) return
      const focusables = [
        ...modalRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, iframe, [tabindex]:not([tabindex="-1"])'),
      ].filter((el) => el.offsetParent !== null)
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (!first || !last) return
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      opener?.focus()
    }
  }, [])

  const u = upcoming(item)
  const g = parseGrowth(item.net)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`تفاصيل سهم ${item.name}`}
      >
        <button ref={closeRef} className="modal-x" onClick={onClose} aria-label="إغلاق"><X size={18} aria-hidden /></button>

        <div className="modal-head">
          <Avatar sym={item.sym} size={56} />
          <div>
            <h2>{item.name}</h2>
            <div className="modal-sub">
              <span className="sym">{item.sym}</span>
              <span className="exch">{item.ex}</span>
              <span>{item.sector}</span>
              <span className={'ribbon cat-' + item.cat}>{CAT_LABEL[item.cat]}</span>
            </div>
          </div>
          <div className="modal-price">
            <div className="v">{item.price !== null ? item.price.toFixed(2) : NA}</div>
            {typeof item.change === 'number' && (
              <div className={'modal-change ' + (item.change > 0 ? 'up' : item.change < 0 ? 'down' : 'flat')}>
                {item.change > 0 ? '▲ +' : item.change < 0 ? '▼ ' : ''}
                {Math.abs(item.change).toFixed(2)}% اليوم
              </div>
            )}
            {stale && (
              <div className="stale-badge" role="note">
                <TriangleAlert size={12} className="ico" aria-hidden /> آخر سعر متاح بتاريخ {item.asof} — تعذّر تحديثه
              </div>
            )}
            <div className="c">
              درهم · {item.asof ?? NA}
              <span className={'src-badge ' + (item.priceAuto ? 'auto' : 'manual')}>
                {item.priceAuto ? <><RefreshCw size={11} className="ico" aria-hidden /> آلي</> : <><PenLine size={11} className="ico" aria-hidden /> يدوي</>}
              </span>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button
            className={`portfolio-toggle-btn ${added ? 'added' : ''}`}
            onClick={() => togglePortfolioStock(item.sym)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><BriefcaseBusiness size={16} className="ico" aria-hidden />{added ? 'مضاف للمحفظة (اضغط للحذف)' : 'أضف إلى المحفظة'}</span>
          </button>
        </div>

        {item.auto && (
          <div className="auto-notice" role="note">
            <Info size={14} className="ico" aria-hidden /> بيانات هذا السهم آلية بالكامل من TradingView (الأسعار والأساسيات لآخر 12 شهرًا والتوزيعات) ولم تُراجَع يدويًا — تحقّق من إفصاحات الشركة الرسمية.
          </div>
        )}

        {u && isAlert(u) && (
          <div className="modal-alert">
            <AlarmClock size={14} className="ico" aria-hidden /> {u.label}{' '}
            {u.n === null ? '(التاريخ لم يُعلن بعد)' : `— خلال ${u.n} يوم`}
            {u.ps ? ` · ${u.ps}` : ''}
          </div>
        )}

        <div className="modal-grid">
          <section className="modal-card">
            <h3>المؤشرات المالية</h3>
            <Row k="القيمة السوقية" val={v(item.mcap)} />
            <Row k="مكرر الربحية (P/E)" val={v(item.pe)} />
            <Row k="ربحية السهم (EPS)" val={v(item.eps)} />
            <Row k="العائد على حقوق الملكية" val={v(item.roe)} />
            <Row k="صافي الربح" val={v(item.net)} />
            <Row k="الإيرادات" val={v(item.rev)} />
            <Row k="نمو صافي الربح" val={g === null ? v(null) : `${g > 0 ? '+' : ''}${g}%`} />
            {item.low52 != null && item.high52 != null && (
              <Row k="المدى خلال 52 أسبوعًا" val={<span dir="ltr">{item.low52.toFixed(2)} – {item.high52.toFixed(2)}</span>} />
            )}
          </section>

          <section className="modal-card">
            <h3>الملف الوصفي</h3>
            <Snowflake items={[{ stock: item, color: symColor(item.sym) }]} height={230} />
            <p className="modal-note">محاور وصفية محايدة مشتقة من البيانات المتاحة — ليست تقييمًا استثماريًا.</p>
          </section>

          <section className="modal-card wide">
            <h3>التوزيعات</h3>
            <div className="modal-divgrid">
              <Row k="لكل سهم" val={dv('ps', item.div.ps)} />
              <Row k="العائد النقدي" val={dv('yld', item.div.yld)} />
              <Row k="التكرار" val={v(item.div.freq)} />
              <Row
                k="آخر يوم شراء"
                val={ledDerived ? <>{ledDerived}<span className="auto-mark" title="مشتق: يوم التداول السابق لتاريخ الاستبعاد (T+0 قبل T+1). يتخطى العطل الرسمية المعروفة (الهجرية منها متوقعة) — تحقّق من إفصاح السوق">تقديري</span></> : v(item.div.lastEnt)}
              />
              <Row k="تاريخ الاستبعاد" val={dv('exd', item.div.exd)} />
              <Row k="إغلاق السجل" val={v(item.div.rec)} />
              <Row k="تاريخ الدفع" val={dv('pay', item.div.pay)} />
              <Row k="الجمعية العمومية" val={v(item.div.agm)} />
              {item.div.nextExd && <Row k="استبعاد الشريحة القادمة" val={dv('nextExd', item.div.nextExd)} />}
              {item.div.nextPay && <Row k="دفع الشريحة القادمة" val={dv('nextPay', item.div.nextPay)} />}
              {item.div.nextPs && <Row k="مبلغ الشريحة القادمة" val={dv('nextPs', item.div.nextPs)} />}
            </div>
            {item.div.note && <div className="modal-tag"><Info size={13} className="ico" aria-hidden /> {item.div.note}</div>}
            {item.div.src && (
              <p className="modal-note">
                المصدر الرسمي: <a href={item.div.src.url} target="_blank" rel="noopener noreferrer">{item.div.src.label}</a> · روجع في {item.div.src.asof}
              </p>
            )}
            <CalendarSubscribe sym={item.sym} />
          </section>
          {(past.length > 0 || archivePending) && (
            <section className="modal-card wide" aria-labelledby="sd-hist-h">
              <h3 id="sd-hist-h">سجل التوزيعات</h3>
              {archivePending ? (
                <span className="na">جارٍ التحميل…</span>
              ) : (
                <div className="tablewrap sd-hist" tabIndex={0} role="region" aria-label="سجل توزيعات السهم (قابل للتمرير)">
                  <table>
                    <thead>
                      <tr><th>الاستبعاد</th><th>آخر يوم شراء</th><th>الدفع</th><th>المبلغ</th><th>المصدر</th></tr>
                    </thead>
                    <tbody>
                      {past.slice(0, 12).map((e) => (
                        <tr key={e.exd}>
                          <td>{e.exd}</td>
                          <td>{v(e.led)}</td>
                          <td>{v(e.pay)}</td>
                          <td>{v(e.ps)}</td>
                          <td>
                            {e.url ? (
                              <a href={e.url} target="_blank" rel="noopener noreferrer">{e.src === 'dfm' ? 'سوق دبي' : e.src === 'adx' ? 'سوق أبوظبي' : 'إفصاح'}</a>
                            ) : e.src === 'dfm' ? 'سوق دبي' : e.src === 'adx' ? 'سوق أبوظبي' : e.verified ? 'المنصة' : <span className="auto-mark" title="تاريخ آلي من TradingView — تحقّق من إفصاح الشركة">يلزم التحقق</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="modal-note">يتراكم السجل مع كل تحديث يومي منذ ديسمبر 2026 (ومعه جدول سوق دبي الرسمي لسنة 2026 كاملة).</p>
            </section>
          )}
          {health.cls !== 'none' && (
            <section className="modal-card wide" aria-labelledby="sd-sus-h">
              <div className="sus-card-head">
                <h3 id="sd-sus-h" style={{ margin: 0 }}>استدامة التوزيع</h3>
                {finPending ? <span className="na">جارٍ التحميل…</span> : <><HealthBadge h={health} /><ScoreMeter h={health} /></>}
              </div>
              {!finPending && (
                <>
                  <div className="modal-divgrid">
                    {(['payout', 'fcf', 'leverage', 'growth', 'record'] as const).map((k) => (
                      <Row key={k} k={FACTOR_LABEL[k]} val={<FactorValue h={health} k={k} />} />
                    ))}
                  </div>
                  {health.flags.length > 0 && (
                    <ul className="sus-card-flags">{health.flags.map((f) => <li key={f}>{f}</li>)}</ul>
                  )}
                  <p className="modal-note">
                    خمسة محاور من البيانات المالية (TradingView). وصف لقدرة الشركة على تمويل توزيعها — ليس توصية.{' '}
                    <Link to="/sustainability" onClick={onClose}>المنهجية وكل الأسهم</Link>
                  </p>
                </>
              )}
            </section>
          )}
          <section className="modal-card wide chart">
            <div className="modal-chart-head">
              <h3 className="modal-chart-h"><ChartCandlestick size={16} className="ico" aria-hidden /> سعر الإغلاق</h3>
              <div className="o-tf-group">
                {(['1M', '3M', '6M', '1Y'] as const).map((tf) => (
                  <button key={tf} className={'chart-timeframe-btn' + (tf === tfSel ? ' active' : '')} aria-pressed={tf === tfSel} onClick={() => setTfSel(tf)}>
                    {TF_LABEL[tf]}
                  </button>
                ))}
              </div>
            </div>
            {series ? (
              <>
                <PriceChart points={series.points} up={series.up} height={240} label={`سعر إغلاق ${item.sym} — ${TF_LABEL[tfSel]}`} />
                <div className={'modal-chart-sum ' + (series.up ? 'up' : 'down')}>
                  {series.up ? '▲' : '▼'} {series.changePct.toFixed(2)}% خلال {TF_LABEL[tfSel]} · الأعلى {series.high.toFixed(2)} · الأدنى {series.low.toFixed(2)}
                </div>
              </>
            ) : histPending ? (
              <div className="chart-skeleton" role="status" aria-label="جارٍ تحميل الأسعار التاريخية" style={{ height: 240 }} />
            ) : (
              <div className="chart-empty" style={{ height: 160 }}>
                <b>لا يتوفر سجل أسعار تاريخي لهذا السهم بعد</b>
                <span>يمكن فتح مخطط TradingView المتقدم أدناه.</span>
              </div>
            )}
            {showTv ? (
              <iframe
                src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_chart&symbol=${(item.tradingview ?? `${item.ex}-${item.sym}`).replace('-', ':')}&interval=D&hidesidetoolbar=1&symboledit=0&saveimage=0&toolbarbg=f1f3f6&theme=${theme}&style=1&timezone=Exchange&locale=ar`}
                className="modal-chart-frame"
                title={`مخطط TradingView المتقدم — ${item.name}`}
              />
            ) : (
              <button className="chip tv-load" onClick={() => setShowTv(true)}>
                فتح المخطط الفني المتقدم (TradingView) — يُحمَّل من موقع خارجي
              </button>
            )}
          </section>
        </div>

        <div className="modal-foot">
          لأغراض المعلومات فقط — لا توصية بالشراء أو البيع. تحقّق من الإفصاح الرسمي في سوق دبي أو أبوظبي قبل أي قرار.
        </div>
      </div>
    </div>
  )
}
