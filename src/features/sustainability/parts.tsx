import type { DividendHealth, FactorKey } from '@/dividendHealth'
import { CLASS_LABEL, GRADE_LABEL } from '@/dividendHealth'
import './sustainability.css'

/** شارة التصنيف الوصفي (دخل مستقر / نمو / مخاطر أعلى / بيانات غير كافية). */
export function HealthBadge({ h }: { h: DividendHealth }) {
  return <span className={'sus-badge c-' + h.cls}>{CLASS_LABEL[h.cls]}</span>
}

/** الدرجة رقمًا مع شريط بلونها، أو «—» حين لا تكفي البيانات. */
export function ScoreMeter({ h }: { h: DividendHealth }) {
  if (h.score == null || !h.grade) return <span className="na">—</span>
  return (
    <span className={'sus-score g-' + h.grade} title={`درجة الاستدامة ${h.score} من 100 — ${GRADE_LABEL[h.grade]}، محسوبة من ${h.factors.length} محاور من 5`}>
      <b>{h.score}</b>
      <span className="sus-bar" aria-hidden><i style={{ inlineSize: `${h.score}%` }} /></span>
      <small>{GRADE_LABEL[h.grade]}{h.factors.length < 5 && ` · ${h.factors.length} محاور`}</small>
    </span>
  )
}

/** قيمة محور واحد ملوّنة بحكمه، أو «لا ينطبق» للقطاعات المالية، أو «—» عند غياب البيانات. */
export function FactorValue({ h, k }: { h: DividendHealth; k: FactorKey }) {
  const f = h.factors.find((x) => x.key === k)
  if (!f) return <span className="na">{h.skipped.includes(k) ? 'لا ينطبق' : '—'}</span>
  return <span className={'sus-v v-' + f.verdict} title={f.note}>{f.shown}</span>
}
