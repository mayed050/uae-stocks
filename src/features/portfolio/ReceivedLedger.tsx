import { useMemo } from 'react'
import { HandCoins } from 'lucide-react'
import type { Holding } from '@/store'
import { useDividendArchive } from '@/store'
import { computeLedger } from '@/ledger'
import { cell } from '@/components/ui/cell'

const MONTHS = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس']
const aed = (n: number) => `${Math.round(n).toLocaleString('en-US')} درهم`

/**
 * دفتر التوزيعات المستلمة: كل توزيع مدفوع في الأرشيف × الكمية الحالية، مجمّعًا بالسنة والشهر، والعائد على
 * التكلفة لآخر 12 شهرًا. الافتراض (الكمية الحالية يوم الاستحقاق) معلَن تحت الأرقام.
 */
export default function ReceivedLedger({ holdings }: { holdings: Holding[] }) {
  const { events, pending, failed } = useDividendArchive()
  const l = useMemo(() => computeLedger(holdings, events), [holdings, events])
  const year = new Date().getFullYear()
  const max = Math.max(...l.thisYearMonths, 1)
  const nameMonth = new Date().getMonth()

  return (
    <section className="panel pl-panel" aria-labelledby="pl-h">
      <h2 id="pl-h" className="panel-h"><HandCoins size={17} className="ico" aria-hidden /> التوزيعات المستلمة</h2>
      {pending ? (
        <div className="chart-skeleton skel-sm" role="status" aria-label="جارٍ تحميل سجل التوزيعات" />
      ) : failed ? (
        <p className="pl-note">تعذّر جلب سجل التوزيعات؛ أعد تحميل الصفحة لاحقًا.</p>
      ) : l.rows.length === 0 ? (
        <p className="pl-note">لا توزيعات مدفوعة لأسهم محفظتك في السجل بعد. يتراكم السجل مع كل تحديث يومي.</p>
      ) : (
        <>
          <div className="pl-kpis">
            <div><span className="pl-k">{year}</span><b>{aed(l.byYear[String(year)] ?? 0)}</b></div>
            <div><span className="pl-k">آخر 12 شهرًا</span><b>{aed(l.ttm)}</b></div>
            <div><span className="pl-k">العائد على التكلفة</span><b>{l.yieldOnCost != null ? `${l.yieldOnCost.toFixed(2)}%` : '—'}</b></div>
          </div>

          <div className="pl-months" role="img" aria-label={`المستلم شهريًا في ${year}: ${l.thisYearMonths.map((v, i) => `${MONTHS[i]} ${Math.round(v)}`).filter((_, i) => l.thisYearMonths[i]! > 0).join('، ')} درهم`}>
            {l.thisYearMonths.map((v, i) => (
              <div key={i} className={'pl-col' + (i === nameMonth ? ' now' : '')}>
                <span className="pl-bar" style={{ blockSize: `${(v / max) * 100}%` }} />
                <small>{MONTHS[i]}</small>
              </div>
            ))}
          </div>

          <div className="tablewrap pl-table" tabIndex={0} role="region" aria-label="آخر التوزيعات المستلمة (قابل للتمرير)">
            <table>
              <thead><tr><th>السهم</th><th>الدفع</th><th>للسهم</th><th>الكمية</th><th>المستلم</th></tr></thead>
              <tbody>
                {l.rows.slice(0, 10).map((r) => (
                  <tr key={r.sym + r.exd}>
                    <td><b>{r.sym}</b></td>
                    <td>{r.pay}</td>
                    <td>{cell(r.ps)}</td>
                    <td>{Math.round(r.shares).toLocaleString('en-US')}</td>
                    <td className="pl-amt">{aed(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="pl-note">
        يُحسب كل توزيع مدفوع بكميتك <b>الحالية</b> — أي كأنك كنت تملكها يوم الاستحقاق — لأن المحفظة لا تحفظ تواريخ الشراء.
        {l.percentOnly.length > 0 && ` لم يُحسب ${l.percentOnly.length} توزيعًا أُعلن نسبةً من القيمة الاسمية (${[...new Set(l.percentOnly.map((p) => p.sym))].join('، ')}).`}
      </p>
    </section>
  )
}
