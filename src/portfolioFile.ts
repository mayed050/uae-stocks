/**
 * نقل المحفظة بين الأجهزة بلا خادم ولا حسابات: ملف JSON للتنزيل والاستيراد، ورابط مشاركة يحمل المحفظة
 * مضغوطة في الرابط نفسه. كل ما يدخل يُتحقق منه بعقد قبل أن يمسّ المحفظة الحالية.
 */
import * as z from 'zod/mini'
import { HoldingsSchema } from './data/schema'
import type { Holding } from './store/portfolioStore'

export const APP_ID = 'uae-stocks'

const FileSchema = z.object({
  app: z.literal(APP_ID),
  version: z.literal(1),
  exported: z.string(),
  goal: z.number().check(z.positive()),
  portfolio: HoldingsSchema,
})

export interface PortfolioData {
  portfolio: Holding[]
  goal: number
}

const normalize = (h: z.infer<typeof HoldingsSchema>): Holding[] =>
  h.map((x) => ({ sym: x.sym.toUpperCase(), amount: x.amount, shares: x.shares, cost: x.cost ?? x.amount }))

/** نص ملف التصدير (JSON مقروء). */
export function toFile(d: PortfolioData, now: Date = new Date()): string {
  return JSON.stringify({ app: APP_ID, version: 1, exported: now.toISOString(), goal: d.goal, portfolio: d.portfolio }, null, 2)
}

/** يقرأ ملف تصدير؛ يرمي برسالة عربية مفهومة إن لم يكن ملف محفظة صالحًا. */
export function fromFile(text: string): PortfolioData {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('الملف ليس JSON صالحًا.')
  }
  const r = FileSchema.safeParse(json)
  if (!r.success) throw new Error('الملف ليس ملف محفظة من هذه المنصة، أو أنه تالف.')
  return { portfolio: normalize(r.data.portfolio), goal: r.data.goal }
}

// رابط المشاركة: [goal, [[sym, amount, shares, cost], ...]] ← JSON ← base64url
const round = (n: number, p: number) => Math.round(n * 10 ** p) / 10 ** p

export function toShareParam(d: PortfolioData): string {
  const compact = [d.goal, d.portfolio.map((h) => [h.sym, round(h.amount, 2), round(h.shares, 4), round(h.cost, 2)])]
  const bytes = new TextEncoder().encode(JSON.stringify(compact))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const CompactSchema = z.tuple([
  z.number().check(z.positive()),
  z.array(z.tuple([z.string().check(z.regex(/^[A-Za-z0-9_]{1,20}$/)), z.number(), z.number(), z.number()])).check(z.maxLength(200)),
])

/** يفكّ معامل رابط المشاركة؛ null إن كان تالفًا أو غير صالح. */
export function fromShareParam(param: string): PortfolioData | null {
  try {
    const bin = atob(param.replace(/-/g, '+').replace(/_/g, '/'))
    const json: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    const r = CompactSchema.safeParse(json)
    if (!r.success) return null
    const [goal, rows] = r.data
    const holdings = HoldingsSchema.safeParse(rows.map(([sym, amount, shares, cost]) => ({ sym, amount, shares, cost })))
    return holdings.success ? { portfolio: normalize(holdings.data), goal } : null
  } catch {
    return null
  }
}

/** رموز المحفظة مفصولة بفاصلة (لمهمة الملخص الصباحي). */
export const symbolsOf = (d: PortfolioData) => d.portfolio.map((h) => h.sym).join(', ')
