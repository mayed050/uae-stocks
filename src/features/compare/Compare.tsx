import { Trophy, Star, Search } from 'lucide-react'
import { useState } from 'react'
import { CAT_LABEL } from '@/data'
import type { Stock } from '@/data'
import { useStocks } from '@/store'
import { symColor, parseYield, parseAmount, normalizeAr } from '@/format'
import Snowflake from '@/components/Snowflake'
import Avatar from '@/components/Avatar'
import { cell as v } from '@/components/ui/cell'
import PageHeader from '@/components/ui/PageHeader'
import './compare.css'

const MAX = 6 // تم الترقية للمقارنة بين حتى 6 أسهم

interface Metric {
  k: string
  get: (s: Stock) => React.ReactNode
  val?: (s: Stock) => number | null
  better?: 'higher' | 'lower'
}

const METRICS: Metric[] = [
  { k: 'السوق', get: (s) => s.ex },
  { k: 'القطاع', get: (s) => s.sector },
  { k: 'التصنيف الاستثماري', get: (s) => CAT_LABEL[s.cat] },
  { k: 'السعر الحالي', get: (s) => v(s.price !== null ? `${s.price.toFixed(2)} درهم` : null), val: (s) => s.price },
  { k: 'القيمة السوقية', get: (s) => v(s.mcap), val: (s) => parseAmount(s.mcap), better: 'higher' },
  { k: 'مكرر الربحية (P/E)', get: (s) => v(s.pe), val: (s) => s.pe, better: 'lower' },
  { k: 'ربحية السهم (EPS)', get: (s) => v(s.eps), val: (s) => parseFloat(s.eps ?? '') || null, better: 'higher' },
  { k: 'العائد على حقوق الملكية (ROE)', get: (s) => v(s.roe), val: (s) => parseFloat(s.roe ?? '') || null, better: 'higher' },
  { k: 'صافي الربح الإجمالي', get: (s) => v(s.net) },
  { k: 'الإيرادات التشغيلية', get: (s) => v(s.rev), val: (s) => parseAmount(s.rev), better: 'higher' },
  { k: 'التوزيع الأخير/سهم', get: (s) => v(s.div.ps) },
  { k: 'العائد النقدي المالي (%)', get: (s) => v(s.div.yld), val: (s) => parseYield(s.div.yld), better: 'higher' },
  { k: 'تكرار التوزيع', get: (s) => v(s.div.freq) },
  { k: 'آخر يوم شراء (تاريخ الاستحقاق)', get: (s) => v(s.div.lastEnt) },
  { k: 'تاريخ الاستبعاد من التوزيع', get: (s) => v(s.div.exd) },
  { k: 'تاريخ إغلاق السجل', get: (s) => v(s.div.rec) },
  { k: 'تاريخ دفع الأرباح', get: (s) => v(s.div.pay) },
  { k: 'الجمعية العمومية', get: (s) => v(s.div.agm) },
  { k: 'شريحة التوزيع القادمة', get: (s) => v(s.div.nextExd) },
  { k: 'تاريخ دفع الشريحة القادمة', get: (s) => v(s.div.nextPay) },
  { k: 'ملاحظات وتنبيهات التوزيع', get: (s) => <span className="cmp-note">{v(s.div.note)}</span> },
]

export default function Compare() {
  const { stocks: DATA } = useStocks()
  // افتراضياً نقارن 4 أسهم ريادية ليعرض واجهة مبهرة عند أول تحميل للصفحة
  const [syms, setSyms] = useState<string[]>(['EMAAR', 'FAB', 'ADNOCGAS', 'DEWA'])
  const picked = syms.map((sy) => DATA.find((d) => d.sym === sy)!).filter(Boolean)

  // قبل البحث: الأسهم المُراجَعة يدويًا؛ ومع البحث: أول 24 نتيجة من كامل السوق — والمختارة ظاهرة دائمًا
  const [pq, setPq] = useState('')
  const term = normalizeAr(pq)
  const matches = term
    ? DATA.filter((s) => normalizeAr(`${s.name} ${s.sym} ${s.sector}`).includes(term)).slice(0, 24)
    : DATA.filter((s) => !s.auto)
  const pickList = [...picked, ...matches.filter((s) => !syms.includes(s.sym))]

  function toggle(sym: string) {
    setSyms((cur) =>
      cur.includes(sym) ? cur.filter((s) => s !== sym) : cur.length >= MAX ? cur : [...cur, sym],
    )
  }

  // من يتصدّر أكثر الفئات القابلة للمقارنة (للمقاييس ذات «الأفضل»)
  // بلا useMemo يدوي: React Compiler يحفظ النتيجة تلقائيًا
  const leaderboard = (() => {
    const wins = new Map<string, number>()
    picked.forEach((s) => wins.set(s.sym, 0))
    let scored = 0
    METRICS.forEach((m) => {
      const getVal = m.val
      const better = m.better
      if (!getVal || !better) return
      const vals = picked
        .map((s) => ({ sym: s.sym, v: getVal(s) }))
        .filter((x): x is { sym: string; v: number } => x.v !== null)
      if (vals.length < 2) return
      scored++
      const best = better === 'higher' ? Math.max(...vals.map((x) => x.v)) : Math.min(...vals.map((x) => x.v))
      vals.filter((x) => x.v === best).forEach((x) => wins.set(x.sym, (wins.get(x.sym) ?? 0) + 1))
    })
    const ranked = [...wins.entries()].map(([sym, count]) => ({ sym, count })).sort((a, b) => b.count - a.count)
    return { ranked, scored }
  })()

  return (
    <div className="view">
      <PageHeader title="المقارنة التفصيلية للأسهم">
        اختر حتى {MAX} أسهم لمقارنتها جنبًا إلى جنب وبأدق التفاصيل المالية والتنظيمية ({picked.length}/{MAX})
      </PageHeader>

      {/* اختيار الأسهم: المختارة + نتائج البحث (أو الأسهم المُراجَعة يدويًا قبل البحث) */}
      <div className="search pick-search">
        <Search size={16} className="ico" aria-hidden />
        <input aria-label="ابحث عن سهم لإضافته إلى المقارنة" placeholder={`ابحث بين ${DATA.length} سهمًا بالاسم أو الرمز…`} value={pq} onChange={(e) => setPq(e.target.value)} />
      </div>
      <div className="pick-grid">
        {pickList.map((s) => (
          <button
            key={s.sym}
            className={'pick' + (syms.includes(s.sym) ? ' on' : '')}
            onClick={() => toggle(s.sym)}
            disabled={!syms.includes(s.sym) && syms.length >= MAX}
          >
            <Avatar sym={s.sym} size={24} />
            {s.sym}
          </button>
        ))}
      </div>

      {picked.length === 0 ? (
        <div className="empty">اختر سهماً واحداً على الأقل من القائمة أعلاه لبدء المقارنة الفورية.</div>
      ) : (
        <>
          {(leaderboard.ranked[0]?.count ?? 0) > 0 && (
            <div className="panel cmp-leader">
              <Trophy size={22} className="ico" color="var(--warn)" aria-hidden />
              <div>
                <div className="cmp-leader-h">
                  الأكثر تصدّراً: <span className="cmp-good">{leaderboard.ranked[0]?.sym}</span> — تصدّر {leaderboard.ranked[0]?.count} من {leaderboard.scored} فئة مقارَنة
                </div>
                <div className="cmp-leader-sub">
                  {leaderboard.ranked.map((r) => `${r.sym}: ${r.count}`).join('  ·  ')}
                </div>
              </div>
            </div>
          )}
          <div className="compare-wrap">
          {/* مخطط رادار التوزيعات Snowflake والرمز اللوني */}
          <div className="panel cmp-radar">
            <h3 className="panel-h cmp-radar-h">الملف الوصفي والتقييم المقارن (Snowflake Radar)</h3>
            <div className="cmp-radar-chart">
              <Snowflake items={picked.map((s) => ({ stock: s, color: symColor(s.sym) }))} height={340} />
            </div>
            <div className="legend cmp-legend">
              {picked.map((s) => (
                <span key={s.sym} className="legend-item cmp-legend-item">
                  <i style={{ background: symColor(s.sym) }} />
                  {s.sym}
                </span>
              ))}
            </div>
          </div>

          {/* جدول المقارنة الشامل مع تمييز القيم الأفضل */}
          <div className="tablewrap" tabIndex={0} role="region" aria-label="جدول المقارنة (قابل للتمرير)">
            <table>
              <thead>
                <tr>
                  <th className="cmp-th-k">المؤشر المالي</th>
                  {picked.map((s) => (
                    <th key={s.sym} className="cmp-th">
                      <span className="cellname cmp-th-name">
                        <Avatar sym={s.sym} size={28} />
                        <span>
                          <span className="cn-name">{s.name.split('—')[0]}</span>
                          <span className="cn-sym">{s.sym} <span className={'exch ex-' + s.ex}>{s.ex}</span></span>
                        </span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRICS.map((m) => {
                  // استخراج القيم الرقمية لمقارنتها وتحديد الأفضل
                  const numericVals = picked
                    .map((s) => (m.val ? m.val(s) : null))
                    .filter((x): x is number => x !== null)

                  let bestVal: number | null = null
                  if (numericVals.length > 0 && m.better) {
                    if (m.better === 'higher') {
                      bestVal = Math.max(...numericVals)
                    } else {
                      bestVal = Math.min(...numericVals)
                    }
                  }

                  return (
                    <tr key={m.k}>
                      <td className="metric-k cmp-td-k">{m.k}</td>
                      {picked.map((s) => {
                        const cellVal = m.get(s)
                        const sNumVal = m.val ? m.val(s) : null
                        const isBest = bestVal !== null && sNumVal === bestVal

                        return (
                          <td
                            key={s.sym}
                            className={'cmp-td' + (isBest ? ' best' : '')}
                          >
                            {isBest && (
                              <span className="cmp-star" title="الأفضل في هذه الفئة">
                                <Star size={13} className="ico" fill="currentColor" aria-hidden />
                              </span>
                            )}
                            {cellVal}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </div>
  )
}
