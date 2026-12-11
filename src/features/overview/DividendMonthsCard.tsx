import { CalendarDays } from 'lucide-react'

export interface MonthDatum {
  m: string
  count: number
}

/** بطاقة مدمجة تُظهر ازدحام تواريخ التوزيعات على أشهر السنة (من monthData). */
export default function DividendMonthsCard({ data }: { data: MonthDatum[] }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const currentMonth = new Date().getMonth()

  return (
    <div className="panel o-sector-panel">
      <h3 className="panel-h o-h-underline">
        <CalendarDays size={16} className="ico" aria-hidden /> ازدحام شهور التوزيعات
      </h3>
      <div className="dm-chart">
        {data.map((d, i) => (
          <div key={d.m} className={'dm-col' + (d.count > 0 ? ' has' : '') + (i === currentMonth ? ' now' : '')}>
            <span className="dm-n">{d.count || ''}</span>
            <div
              title={`${d.m}: ${d.count} تاريخ استحقاق/دفع`}
              className="dm-bar"
              style={{ height: `${(d.count / max) * 100}%` }}
            />
            <span className="dm-m">
              {d.m.slice(0, 3)}
            </span>
          </div>
        ))}
      </div>
      <div className="dm-note">
        عدد تواريخ الاستحقاق والدفع في كل شهر — الشهر الحالي مميّز
      </div>
    </div>
  )
}
