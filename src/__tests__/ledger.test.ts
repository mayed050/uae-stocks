import { describe, expect, it } from 'vitest'
import type { DividendEvent } from '@/data'
import { computeLedger } from '@/ledger'

const ev = (o: Partial<DividendEvent>): DividendEvent => ({ exd: '2026-04-10', led: null, rec: null, pay: '2026-04-20', agm: null, ps: '6.2 فلس', aed: 0.062, src: 'dfm', url: null, verified: true, ...o })
const today = new Date(2026, 11, 12)

describe('computeLedger', () => {
  const archive = {
    DEWA: [ev({ exd: '2026-10-15', pay: '2026-10-28' }), ev({}), ev({ exd: '2025-04-10', pay: '2025-04-21' })],
    EMAAR: [ev({ exd: '2026-12-20', pay: '2027-01-05', aed: 0.5 })], // لم يُدفع بعد
    CBD: [ev({ exd: '2026-03-06', pay: '2026-03-12', ps: '58.62% من القيمة الاسمية', aed: null })],
  }
  const holdings = [
    { sym: 'DEWA', amount: 2610, shares: 1000, cost: 2500 },
    { sym: 'EMAAR', amount: 1178, shares: 100, cost: 1000 },
    { sym: 'CBD', amount: 900, shares: 100, cost: 800 },
  ]

  it('المدفوع فقط × الكمية، مجمّعًا بالسنة والشهر وآخر 12 شهرًا', () => {
    const l = computeLedger(holdings, archive, today)
    expect(l.rows.map((r) => r.pay)).toEqual(['2026-10-28', '2026-04-20', '2025-04-21'])
    expect(l.byYear['2026']).toBeCloseTo(124)
    expect(l.byYear['2025']).toBeCloseTo(62)
    expect(l.thisYearMonths[3]).toBeCloseTo(62)
    expect(l.thisYearMonths[9]).toBeCloseTo(62)
    expect(l.ttm).toBeCloseTo(124)
    expect(l.yieldOnCost).toBeCloseTo((124 / 4300) * 100)
  })

  it('النسبة من القيمة الاسمية تُذكر منفصلة ولا تُخمَّن', () => {
    expect(computeLedger(holdings, archive, today).percentOnly).toEqual([{ sym: 'CBD', exd: '2026-03-06', ps: '58.62% من القيمة الاسمية' }])
  })

  it('محفظة فارغة أو بلا كميات', () => {
    const l = computeLedger([{ sym: 'DEWA', amount: 0, shares: 0, cost: 0 }], archive, today)
    expect(l).toMatchObject({ rows: [], ttm: 0, yieldOnCost: null })
  })
})
