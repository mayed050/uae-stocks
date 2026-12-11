import { describe, expect, it } from 'vitest'
import type { FinRecord } from '@/data'
import { classify, dividendHealth, gradeOf, nextEntitlement, prevTradingDay, revenueCagr, derivedLastEnt } from '@/dividendHealth'
import { makeStock } from './factory'

/** سجل مالي بقيم سليمة افتراضية، مع تجاوز أي جزء. */
function makeFin(over: Partial<{ [K in keyof FinRecord]: Partial<FinRecord[K]> }> = {}, fy?: FinRecord['fy']): FinRecord {
  const n = null
  return {
    asof: '2026-12-01',
    ttm: { rev: 10e9, net: 2e9, eps: 1, grossM: n, opM: n, netM: n, roe: n, roa: n, fcf: 3e9, ebitda: 4e9, ...over.ttm },
    bal: { assets: n, liab: n, equity: 10e9, debt: 2e9, cash: 1e9, netDebt: 1e9, bvps: n, curRatio: n, de: 0.2, ...over.bal },
    val: { pb: n, ps: n, evEbitda: n, payout: 50, ...over.val },
    own: { shares: 1e9, float: n, floatPct: n, isin: n, ...over.own },
    rel: { last: n, next: n },
    perf: { w: n, m1: n, m3: n, ytd: n, y1: n },
    tech: { rsi: n, sma50: n, sma200: n, beta: n, avgVol30: n },
    fy: fy ?? [2025, 2024, 2023, 2022, 2021].map((y, i) => ({ y, rev: 10e9 / Math.pow(1.1, i), net: 2e9, eps: 1, dps: 1, assets: n, debt: n, fcf: n })),
    fq: n,
  }
}

const company = (over = {}, div = {}) => makeStock({ sector: 'مرافق', price: 20, ...over }, { yld: '~5%', ...div })

describe('dividendHealth', () => {
  it('شركة سليمة: كل المحاور الخمسة وتصنيف «دخل نقدي مستقر»', () => {
    const h = dividendHealth(company(), makeFin())
    expect(h.factors.map((f) => f.key)).toEqual(['payout', 'fcf', 'leverage', 'growth', 'record'])
    expect(h.score).toBe(100)
    expect(h.grade).toBe('strong')
    expect(h.cls).toBe('stable')
    expect(h.flags).toEqual([])
  })

  it('البنوك: يُستبعد التدفق الحر والمديونية ويُعاد الوزن على البقية', () => {
    const h = dividendHealth(company({ sector: 'بنوك' }), makeFin({ ttm: { fcf: null } }))
    expect(h.skipped).toEqual(['fcf', 'leverage'])
    expect(h.factors.map((f) => f.key)).toEqual(['payout', 'growth', 'record'])
    expect(h.score).toBe(100)
  })

  it('توزيع يفوق الأرباح وتدفق حر سالب: تنبيهان صريحان ودرجة منخفضة', () => {
    const h = dividendHealth(company({}, { yld: '~9%' }), makeFin({ val: { payout: 140 }, ttm: { fcf: -1e9 } }))
    expect(h.flags).toEqual(expect.arrayContaining(['التوزيع يفوق صافي الربح', 'تدفق نقدي حر سالب']))
    expect(h.cls).toBe('risk')
  })

  it('شركة خاسرة: محور نسبة التوزيع صفر', () => {
    const h = dividendHealth(company(), makeFin({ ttm: { net: -5e8 } }))
    expect(h.factors.find((f) => f.key === 'payout')).toMatchObject({ points: 0, shown: 'خسارة' })
    expect(h.flags).toContain('الشركة خاسرة في آخر 12 شهرًا')
  })

  it('سهم بلا توزيع لا يُقيَّم، وسهم بلا سجل مالي «بيانات غير كافية»', () => {
    expect(dividendHealth(company({}, { yld: null, ps: null }), makeFin()).cls).toBe('none')
    expect(dividendHealth(company(), null).cls).toBe('insufficient')
  })

  it('أقل من ثلاثة محاور متاحة: بلا درجة', () => {
    const fin = makeFin({ val: { payout: null } }, [{ y: 2025, rev: 1e9, net: 1, eps: 1, dps: 1, assets: null, debt: null, fcf: null }])
    const h = dividendHealth(company({ sector: 'بنوك' }), fin)
    expect(h.score).toBeNull()
    expect(h.cls).toBe('insufficient')
  })

  it('خفض التوزيع يُخصم ويُرفع تنبيهًا', () => {
    const fy = [2025, 2024, 2023].map((y, i) => ({ y, rev: 1e9, net: 1, eps: 1, dps: [0.5, 1, 1][i]!, assets: null, debt: null, fcf: null }))
    const h = dividendHealth(company(), makeFin({}, fy))
    // 3 سنوات توزيع من 5 = 9 نقاط، ناقص 4 للخفض المستمر
    expect(h.factors.find((f) => f.key === 'record')).toMatchObject({ points: 5 })
    expect(h.flags).toContain('خُفِّض التوزيع سابقًا')
  })

  it('خفض استُعيد في السنة التالية (تأرجح نسبة الشرائح بين السنوات) لا يُعدّ خفضًا', () => {
    const fy = [0.186, 0.124, 0.186, 0.124, 0.124].map((dps, i) => ({ y: 2025 - i, rev: 1e9, net: 1, eps: 1, dps, assets: null, debt: null, fcf: null }))
    const h = dividendHealth(company(), makeFin({}, fy))
    expect(h.factors.find((f) => f.key === 'record')).toMatchObject({ points: 15, shown: '5 من آخر 5 سنوات' })
    expect(h.flags).not.toContain('خُفِّض التوزيع سابقًا')
  })
})

describe('revenueCagr', () => {
  it('يحسب النمو المركّب ويتجاهل القفزات غير المعقولة (إدراج حديث أو إعادة هيكلة)', () => {
    expect(revenueCagr(makeFin())).toBeCloseTo(10, 5)
    const jump = [{ y: 2025, rev: 17e9 }, { y: 2024, rev: 3e9 }].map((r) => ({ ...r, net: 1, eps: 1, dps: 1, assets: null, debt: null, fcf: null }))
    expect(revenueCagr(makeFin({}, jump))).toBeNull()
  })
})

describe('classify / gradeOf', () => {
  it('الحدود', () => {
    expect(classify(80, 5, 5)).toBe('stable')
    expect(classify(80, 2, 5)).toBe('growth')
    expect(classify(55, 7, 5)).toBe('risk')
    expect(classify(57, 4.9, 1.7)).toBe('risk')
    expect(classify(47, 3.1, 16)).toBe('growth')
    expect(classify(70, 3, -2)).toBe('growth')
    expect(classify(50, 3, -2)).toBe('risk')
    expect(classify(40, 3, 10)).toBe('risk')
    expect([gradeOf(75), gradeOf(55), gradeOf(35), gradeOf(34)]).toEqual(['strong', 'fair', 'watch', 'weak'])
  })
})

describe('نافذة الاستحقاق', () => {
  it('يوم التداول السابق يتخطى السبت والأحد', () => {
    // الإثنين 14 ديسمبر 2026 ← الجمعة 11 ديسمبر
    expect(prevTradingDay(new Date(2026, 11, 14)).getDate()).toBe(11)
    expect(prevTradingDay(new Date(2026, 11, 16)).getDate()).toBe(15)
  })

  it('يتخطى العطل الرسمية: عيد الاتحاد ثابت، وعيد الفطر 2027 متوقع', () => {
    // الجمعة 4 ديسمبر 2026 ← قبلها الخميس 3 والأربعاء 2 عطلة ← الثلاثاء 1 ديسمبر
    expect(prevTradingDay(new Date(2026, 11, 4)).toDateString()).toBe(new Date(2026, 11, 1).toDateString())
    // الجمعة 12 مارس 2027 ← 9–11 مارس عيد الفطر المتوقع ← الإثنين 8 مارس
    expect(prevTradingDay(new Date(2027, 2, 12)).toDateString()).toBe(new Date(2027, 2, 8).toDateString())
  })

  it('يشتق آخر يوم شراء من الاستبعاد ويضعه في أضيق نافذة', () => {
    const today = new Date(2026, 11, 1)
    const e = nextEntitlement(makeStock({}, { exd: '2026-12-14' }), today)
    expect(e).toEqual({ date: '2026-12-11', derived: true, days: 10, window: 14 })
  })

  it('يفضّل التاريخ المعلن ولا يكرره مشتقًا', () => {
    const today = new Date(2026, 11, 1)
    const e = nextEntitlement(makeStock({}, { lastEnt: '2026-12-09', exd: '2026-12-10' }), today)
    expect(e).toEqual({ date: '2026-12-09', derived: false, days: 8, window: 14 })
    // تاريخ معلن قبل عطلة: لا يُضاف بجانبه تاريخ مشتق مختلف من الاستبعاد نفسه
    const h = nextEntitlement(makeStock({}, { lastEnt: '2026-12-01', exd: '2026-12-04' }), new Date(2026, 10, 30))
    expect(h).toMatchObject({ date: '2026-12-01', derived: false })
  })

  it('لا شيء إن كانت المواعيد منقضية، و«آخر يوم شراء» المشتق للعرض', () => {
    expect(nextEntitlement(makeStock({}, { exd: '2026-01-05' }), new Date(2026, 11, 1))).toBeNull()
    expect(derivedLastEnt(makeStock({}, { exd: '2026-01-05' }))).toBe('2026-01-02')
    expect(derivedLastEnt(makeStock({}, { lastEnt: '2026-01-04', exd: '2026-01-05' }))).toBeNull()
  })
})
