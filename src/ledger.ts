/**
 * دفتر التوزيعات المستلمة: من أرشيف التوزيعات × كميات المحفظة. منطق نقي يُختبر.
 *
 * افتراض صريح يُعرض للمستخدم: المحفظة لا تحفظ تواريخ الشراء، فيُحسب كل توزيع مدفوع بالكمية الحالية
 * — أي «لو كنت تملك هذه الكمية يوم الاستحقاق». التوزيع المعلن نسبةً من القيمة الاسمية لا يُحوَّل إلى
 * درهم (القيمة الاسمية تختلف بين الشركات) فيُذكر منفصلًا بدل تخمينه.
 */
import type { DividendEvent } from './data'
import type { Holding } from './store/portfolioStore'

export interface LedgerRow {
  sym: string
  exd: string
  pay: string
  ps: string | null
  aed: number
  shares: number
  amount: number
  official: boolean
}

export interface Ledger {
  rows: LedgerRow[]
  /** السنة ← المجموع بالدرهم. */
  byYear: Record<string, number>
  /** أشهر السنة الجارية (12 خانة) بالدرهم. */
  thisYearMonths: number[]
  /** المستلم في آخر 12 شهرًا. */
  ttm: number
  /** المستلم في آخر 12 شهرًا ÷ إجمالي التكلفة (%) — null بلا تكلفة. */
  yieldOnCost: number | null
  /** توزيعات مدفوعة لم تُحسب لأنها نسبة من القيمة الاسمية. */
  percentOnly: { sym: string; exd: string; ps: string | null }[]
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function computeLedger(holdings: Holding[], archive: Record<string, DividendEvent[]>, today: Date = new Date()): Ledger {
  const todayIso = iso(today)
  const yearAgo = iso(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()))
  const year = String(today.getFullYear())
  const rows: LedgerRow[] = []
  const percentOnly: Ledger['percentOnly'] = []

  for (const h of holdings) {
    if (!(h.shares > 0)) continue
    for (const e of archive[h.sym] ?? []) {
      if (!e.pay || e.pay > todayIso) continue
      if (e.aed == null) {
        percentOnly.push({ sym: h.sym, exd: e.exd, ps: e.ps })
        continue
      }
      rows.push({ sym: h.sym, exd: e.exd, pay: e.pay, ps: e.ps, aed: e.aed, shares: h.shares, amount: e.aed * h.shares, official: e.src !== 'site' })
    }
  }
  rows.sort((a, b) => b.pay.localeCompare(a.pay))

  const byYear: Record<string, number> = {}
  const thisYearMonths = Array<number>(12).fill(0)
  let ttm = 0
  for (const r of rows) {
    const y = r.pay.slice(0, 4)
    byYear[y] = (byYear[y] ?? 0) + r.amount
    if (y === year) thisYearMonths[Number(r.pay.slice(5, 7)) - 1]! += r.amount
    if (r.pay > yearAgo) ttm += r.amount
  }
  const cost = holdings.reduce((a, h) => a + (h.cost > 0 ? h.cost : 0), 0)
  return { rows, byYear, thisYearMonths, ttm, yieldOnCost: cost > 0 ? (ttm / cost) * 100 : null, percentOnly }
}
