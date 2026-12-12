import { describe, expect, it } from 'vitest'
import { fromFile, fromShareParam, symbolsOf, toFile, toShareParam } from '@/portfolioFile'

const d = { goal: 1500, portfolio: [{ sym: 'DEWA', amount: 15000, shares: 5747.1264, cost: 14200 }, { sym: 'EMAAR', amount: 25000, shares: 2122.2411, cost: 23800 }] }

describe('portfolioFile', () => {
  it('ملف التصدير ذهابًا وإيابًا', () => {
    expect(fromFile(toFile(d))).toEqual(d)
  })

  it('يرفض ملفًا ليس JSON أو ليس من المنصة برسالة مفهومة', () => {
    expect(() => fromFile('not json')).toThrow('ليس JSON')
    expect(() => fromFile(JSON.stringify({ app: 'other', version: 1 }))).toThrow('ليس ملف محفظة')
  })

  it('رابط المشاركة ذهابًا وإيابًا، وآمن للروابط', () => {
    const p = toShareParam(d)
    expect(p).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(fromShareParam(p)).toEqual(d)
  })

  it('رابط تالف أو بقيم سالبة أو رموز غريبة ← null', () => {
    expect(fromShareParam('%%%')).toBeNull()
    expect(fromShareParam(btoa(JSON.stringify([1000, [['DEWA', -1, 1, 1]]])))).toBeNull()
    expect(fromShareParam(btoa(JSON.stringify([1000, [['<script>', 1, 1, 1]]])))).toBeNull()
  })

  it('الرموز للملخص الصباحي', () => {
    expect(symbolsOf(d)).toBe('DEWA, EMAAR')
  })
})
