import { describe, expect, it } from 'vitest'
import type { Dataset } from '@/data'
import { buildBrief } from '@/brief'
import { makeStock } from './factory'

const today = new Date(2026, 11, 14) // الإثنين 14 ديسمبر 2026
const data = (stocks: Dataset['stocks']): Dataset => ({ lastUpdated: '2026-12-14T05:00:00.000Z', source: 'test', stocks })

describe('buildBrief', () => {
  const pf = makeStock({ sym: 'DEWA', name: 'ديوا — كهرباء ومياه دبي', sector: 'مرافق' }, { lastEnt: '2026-12-16', exd: '2026-12-17', ps: '6.2 فلس' })
  const far = makeStock({ sym: 'EMAAR', name: 'إعمار' }, { exd: '2027-03-03' })
  const soon = makeStock({ sym: 'FAB', name: 'بنك أبوظبي الأول', ex: 'ADX' }, { exd: '2026-12-18' })
  const late = makeStock({ sym: 'ADIB', name: 'مصرف أبوظبي الإسلامي', ex: 'ADX' }, { exd: '2027-01-20' })

  it('المحفظة كلها بموعدها، والسوق خلال 7 أيام فقط ودون تكرار أسهم المحفظة', () => {
    const b = buildBrief(data([pf, far, soon, late]), {}, ['dewa', 'EMAAR', 'NOPE'], today)
    expect(b.portfolio.map((r) => r.s.sym)).toEqual(['DEWA', 'EMAAR'])
    expect(b.portfolio[0]!.e).toMatchObject({ date: '2026-12-16', derived: false, days: 2, window: 7 })
    expect(b.market.map((r) => r.s.sym)).toEqual(['FAB'])
    expect(b.market[0]!.e).toMatchObject({ date: '2026-12-17', derived: true })
    expect(b.subject).toContain('1 من محفظتك و1 في السوق خلال 7 أيام')
    expect(b.html).toContain('dir="rtl"')
    expect(b.html).toContain('رموز غير موجودة في المنصة: NOPE')
    expect(b.html).toContain('(تقديري)')
  })

  it('لا مواعيد قريبة: موضوع صريح', () => {
    const b = buildBrief(data([far, late]), {}, [], today)
    expect(b.subject).toContain('لا مواعيد استحقاق قريبة')
    expect(b.html).toContain('لم تُحدَّد رموز للمحفظة')
  })

  it('يهرّب HTML في أسماء الأسهم', () => {
    const odd = makeStock({ sym: 'ODD', name: '<b>شركة</b>' }, { exd: '2026-12-16' })
    expect(buildBrief(data([odd]), {}, ['ODD'], today).html).toContain('&lt;b&gt;شركة&lt;/b&gt;')
  })
})
