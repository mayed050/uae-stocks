import { useMemo, useState } from 'react'
import { AlarmClock, Download, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { Stock } from '@/data'
import { useAllFinancials, useStocks } from '@/store'
import { CLASS_LABEL, FACTOR_LABEL, GRADE_LABEL, dividendHealth, nextEntitlement } from '@/dividendHealth'
import type { DividendHealth, Entitlement, FactorKey, HealthClass } from '@/dividendHealth'
import { exportCsv } from '@/export'
import Avatar from '@/components/Avatar'
import PageHeader from '@/components/ui/PageHeader'
import StatCard from '@/components/ui/StatCard'
import { cell } from '@/components/ui/cell'
import { HealthBadge, ScoreMeter, FactorValue } from './parts'
import './sustainability.css'

type Row = { s: Stock; h: DividendHealth; e: Entitlement | null }
type Filter = 'all' | Exclude<HealthClass, 'none'>

const FILTERS: { f: Filter; label: string }[] = [
  { f: 'all', label: 'الكل' },
  { f: 'stable', label: CLASS_LABEL.stable },
  { f: 'growth', label: CLASS_LABEL.growth },
  { f: 'risk', label: CLASS_LABEL.risk },
  { f: 'insufficient', label: CLASS_LABEL.insufficient },
]

const COLS: FactorKey[] = ['payout', 'fcf', 'leverage', 'growth', 'record']

function whenLabel(days: number): string {
  if (days === 0) return 'اليوم'
  if (days === 1) return 'غدًا'
  if (days === 2) return 'بعد يومين'
  return days <= 10 ? `بعد ${days} أيام` : `بعد ${days} يومًا`
}

const nameOf = (s: Stock) => s.name.split('—')[0]?.trim() ?? s.sym

/**
 * استدامة التوزيعات: هل تموّل أرباح الشركة ونقدها الحر توزيعها؟ خمسة محاور من البيانات المالية
 * (financials.json)، وتصنيف وصفي في ثلاث فئات، ونوافذ «آخر يوم شراء» القريبة (7 / 14 / 30 يومًا).
 */
export default function Sustainability({ onOpen }: { onOpen: (s: Stock) => void }) {
  const { stocks } = useStocks()
  const { map, pending, failed } = useAllFinancials()
  const [filter, setFilter] = useState<Filter>('all')

  const rows = useMemo<Row[]>(() => {
    const today = new Date()
    return stocks
      .map((s) => ({ s, h: dividendHealth(s, map[s.sym] ?? null), e: nextEntitlement(s, today) }))
      .filter((r) => r.h.cls !== 'none')
      .sort((a, b) => (b.h.score ?? -1) - (a.h.score ?? -1) || (b.h.yieldPct ?? 0) - (a.h.yieldPct ?? 0))
  }, [stocks, map])

  const counts = useMemo(() => {
    const c: Record<HealthClass, number> = { stable: 0, growth: 0, risk: 0, insufficient: 0, none: 0 }
    rows.forEach((r) => c[r.h.cls]++)
    return c
  }, [rows])

  const soon = useMemo(
    () => rows.filter((r) => r.e?.window).sort((a, b) => a.e!.days - b.e!.days),
    [rows],
  )
  const visible = filter === 'all' ? rows : rows.filter((r) => r.h.cls === filter)

  if (pending) {
    return (
      <div className="view" role="status" aria-label="جارٍ تحميل البيانات المالية">
        <PageHeader title="استدامة التوزيعات" />
        <div className="chart-skeleton" style={{ height: 120 }} />
        <div className="chart-skeleton" style={{ height: 320 }} />
      </div>
    )
  }

  return (
    <div className="view">
      <PageHeader title="استدامة التوزيعات">
        هل تموّل الأرباح والنقد الحر توزيع كل سهم؟ تحليل وصفي محايد من البيانات المالية — ليس توصية بشراء أو بيع
      </PageHeader>

      {failed && (
        <p className="sus-error" role="alert">
          <TriangleAlert size={15} className="ico" aria-hidden /> تعذّر جلب البيانات المالية؛ تظهر الأسهم بلا درجة استدامة. أعد تحميل الصفحة لاحقًا.
        </p>
      )}

      <div className="stats">
        <StatCard color="var(--good)" value={counts.stable} label={CLASS_LABEL.stable} sub="عائد ≥ 4% بدرجة ≥ 60" />
        <StatCard color="var(--brand)" value={counts.growth} label={CLASS_LABEL.growth} sub="عائد أدنى بأساس مالي مقبول" />
        <StatCard color="var(--bad)" value={counts.risk} label={CLASS_LABEL.risk} sub="عائد لا تسنده الأرباح أو النقد" />
        <StatCard color="var(--warn)" value={soon.length} label="آخر يوم شراء خلال 30 يومًا" sub={`منها ${soon.filter((r) => r.e!.window === 7).length} خلال 7 أيام`} />
      </div>

      <h2 className="sec">
        <span className="dot" style={{ background: 'var(--warn)' }} /> <AlarmClock size={16} className="ico" aria-hidden /> نوافذ الاستحقاق القريبة
      </h2>
      {soon.length === 0 ? (
        <p className="sus-empty">لا «آخر يوم شراء» معلن أو مشتق خلال الثلاثين يومًا القادمة.</p>
      ) : (
        <div className="tablewrap" tabIndex={0} role="region" aria-label="نوافذ الاستحقاق القريبة (قابلة للتمرير)">
          <table>
            <thead>
              <tr>
                <th>السهم</th><th>آخر يوم شراء</th><th>المتبقي</th><th>النافذة</th><th>التوزيع/سهم</th><th>العائد</th><th>الاستدامة</th>
              </tr>
            </thead>
            <tbody>
              {soon.map(({ s, h, e }) => (
                <tr key={s.sym} className="rowlink" onClick={() => onOpen(s)}>
                  <td>
                    <button type="button" className="cellname cell-btn" onClick={(e) => { e.stopPropagation(); onOpen(s) }}>
                      <Avatar sym={s.sym} size={28} />
                      <span><span className="cn-name">{nameOf(s)}</span><span className="cn-sym">{s.sym}</span></span>
                    </button>
                  </td>
                  <td>
                    {e!.date}
                    {e!.derived && <span className="auto-mark" title="مشتق: يوم التداول السابق لتاريخ الاستبعاد (T+0 قبل T+1). يتخطى العطل الرسمية المعروفة (الهجرية منها متوقعة) — تحقّق من إفصاح السوق">تقديري</span>}
                  </td>
                  <td><b className={e!.window === 7 ? 'sus-urgent' : undefined}>{whenLabel(e!.days)}</b></td>
                  <td><span className={'sus-window w' + e!.window}>خلال {e!.window} يومًا</span></td>
                  <td>{cell(s.div.ps)}</td>
                  <td>{cell(s.div.yld)}</td>
                  <td><HealthBadge h={h} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sus-head">
        <h2 className="sec">
          <span className="dot" /> <ShieldCheck size={16} className="ico" aria-hidden /> درجة الاستدامة لكل سهم
        </h2>
        <button
          className="chip"
          onClick={() => exportCsv(
            `استدامة-التوزيعات-${new Date().toISOString().slice(0, 10)}`,
            ['السهم', 'الرمز', 'السوق', 'التصنيف', 'الدرجة', 'التقدير', 'العائد %', ...COLS.map((k) => FACTOR_LABEL[k]), 'تنبيهات'],
            rows.map(({ s, h }) => [
              nameOf(s), s.sym, s.ex, CLASS_LABEL[h.cls], h.score, h.grade ? GRADE_LABEL[h.grade] : null,
              h.yieldPct?.toFixed(1),
              ...COLS.map((k) => h.factors.find((f) => f.key === k)?.shown ?? (h.skipped.includes(k) ? 'لا ينطبق' : null)),
              h.flags.join('؛ '),
            ]),
          )}
          title="تصدير جدول الاستدامة إلى Excel/CSV"
        >
          <Download size={14} className="ico" aria-hidden /> تصدير CSV
        </button>
      </div>

      <div className="o-filter-tabs sus-tabs" role="group" aria-label="تصفية حسب التصنيف">
        {FILTERS.map(({ f, label }) => (
          <button key={f} className={'o-filter-tab' + (filter === f ? ' active' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {label} <span className="sus-count">{f === 'all' ? rows.length : counts[f]}</span>
          </button>
        ))}
      </div>

      <div className="tablewrap" tabIndex={0} role="region" aria-label="درجة استدامة التوزيعات (قابلة للتمرير)">
        <table>
          <thead>
            <tr>
              <th>السهم</th><th>التصنيف</th><th>الدرجة</th><th>العائد</th>
              {COLS.map((k) => <th key={k}>{FACTOR_LABEL[k]}</th>)}
              <th>تنبيهات</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ s, h }) => (
              <tr key={s.sym} className="rowlink" onClick={() => onOpen(s)}>
                <td>
                  <button type="button" className="cellname cell-btn" onClick={(e) => { e.stopPropagation(); onOpen(s) }}>
                    <Avatar sym={s.sym} size={28} />
                    <span><span className="cn-name">{nameOf(s)}</span><span className="cn-sym">{s.sym} · {s.ex}</span></span>
                  </button>
                </td>
                <td><HealthBadge h={h} /></td>
                <td><ScoreMeter h={h} /></td>
                <td>{h.yieldPct != null ? `${h.yieldPct.toFixed(1)}%` : cell(null)}</td>
                {COLS.map((k) => <td key={k}><FactorValue h={h} k={k} /></td>)}
                <td className="sus-flags">{h.flags.length ? h.flags.join('، ') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="sec"><span className="dot" style={{ background: 'var(--muted)' }} /> المنهجية</h2>
      <div className="panel sus-method">
        <ul>
          <li><b>{FACTOR_LABEL.payout}</b> (25): حتى 60% ممتاز، وفوق 100% يعني أن التوزيع يتجاوز صافي الربح.</li>
          <li><b>{FACTOR_LABEL.fcf}</b> (25): النقد الحر لآخر 12 شهرًا ÷ (آخر توزيع سنوي × عدد الأسهم)؛ 1.5× فأعلى مريح.</li>
          <li><b>{FACTOR_LABEL.leverage}</b> (20): صافي الدين ÷ EBITDA، وإن غاب فالدين ÷ حقوق الملكية.</li>
          <li><b>{FACTOR_LABEL.growth}</b> (15): النمو السنوي المركّب لآخر 4 سنوات؛ قفزة تتجاوز 60% سنويًا (إدراج حديث أو إعادة هيكلة) لا يُحكم بها.</li>
          <li><b>{FACTOR_LABEL.record}</b> (15): سنوات التوزيع من آخر خمس، وخصم لكل خفض لم يُستعد في السنة التالية.</li>
          <li>البنوك والتأمين والخدمات المالية والاستثمار: لا يُحتسب التدفق الحر ولا المديونية (الودائع والاحتياطيات ليست دينًا تشغيليًا)، ويُعاد الوزن على المحاور الباقية. لا تُعطى درجة بأقل من ثلاثة محاور.</li>
          <li>«آخر يوم شراء» المعلَّم «تقديري» مشتق من تاريخ الاستبعاد بيوم تداول واحد قبله (الاستحقاق T+0، الاستبعاد T+1، التسوية T+2) ويتخطى العطل الرسمية المعروفة؛ تواريخ العطل الهجرية متوقعة إلى أن تُعلن رسميًا.</li>
        </ul>
        <p className="sus-note">
          المصدر: TradingView (آلي، لم يُراجَع يدويًا). التصنيف وصف لحالة البيانات وليس توصية؛ تحقّق دائمًا من القوائم المالية والإفصاحات الرسمية على موقعي السوقين.
        </p>
      </div>
    </div>
  )
}
