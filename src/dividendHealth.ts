/**
 * استدامة التوزيعات النقدية: ارتفاع العائد وحده ليس دليلًا على جودة التوزيع، فيُقاس التوزيع بقدرة
 * الشركة على تمويله من خمسة محاور مستقلة، ثم يُصنَّف السهم في إحدى ثلاث فئات وصفية.
 *
 * منطق نقي بلا اعتماد على المتصفح. المدخلات: سجل السهم من data.json وسجله المالي من financials.json
 * (TradingView). كل محور بلا بيانات يُستبعد ويُعاد وزن الباقي، ولا يُحكم بأقل من ثلاثة محاور.
 * المخرجات وصفية للمقارنة فقط — ليست توصية بشراء أو بيع.
 */
import type { FinRecord, Stock } from './data'
import { parseISO } from './lib'
import { parseYield, getAnnualPs } from './format'
import { isMarketHoliday } from './data/holidays'

export type FactorKey = 'payout' | 'fcf' | 'leverage' | 'growth' | 'record'
export type Verdict = 'good' | 'ok' | 'weak' | 'bad'

export interface Factor {
  key: FactorKey
  label: string
  /** القيمة المقروءة كما تُعرض (مثل «54%» أو «1.6×»). */
  shown: string
  points: number
  max: number
  verdict: Verdict
  note: string
}

export type HealthClass = 'stable' | 'growth' | 'risk' | 'none' | 'insufficient'
export type Grade = 'strong' | 'fair' | 'watch' | 'weak'

export interface DividendHealth {
  sym: string
  /** 0–100 بعد إعادة الوزن على المحاور المتاحة؛ null إن قلّت المحاور عن ثلاثة أو لا توزيع. */
  score: number | null
  grade: Grade | null
  cls: HealthClass
  /** العائد النقدي الجاري بالمئة (من حقل العائد، أو التوزيع السنوي ÷ السعر). */
  yieldPct: number | null
  factors: Factor[]
  /** محاور لا تنطبق على القطاع (مثل التدفق الحر والمديونية للبنوك والتأمين). */
  skipped: FactorKey[]
  /** تنبيهات صريحة تتجاوز الدرجة (توزيع يفوق الأرباح، تدفق حر سالب…). */
  flags: string[]
}

export const FACTOR_LABEL: Record<FactorKey, string> = {
  payout: 'نسبة التوزيع من الأرباح',
  fcf: 'تغطية التدفق النقدي الحر للتوزيع',
  leverage: 'المديونية',
  growth: 'نمو الإيرادات',
  record: 'انتظام التوزيع',
}

export const CLASS_LABEL: Record<HealthClass, string> = {
  stable: 'دخل نقدي مستقر',
  growth: 'نمو مع توزيعات مقبولة',
  risk: 'توزيعات مرتفعة بمخاطر أعلى',
  none: 'لا توزيعات نقدية',
  insufficient: 'بيانات غير كافية',
}

export const GRADE_LABEL: Record<Grade, string> = {
  strong: 'قوية',
  fair: 'مقبولة',
  watch: 'تحت المراقبة',
  weak: 'ضعيفة',
}

/** قطاعات مالية: التدفق النقدي الحر ونسبة الدين لا يصفان قدرتها على التوزيع (الودائع والاحتياطيات ليست دينًا تشغيليًا). */
const FINANCIAL_SECTORS = new Set(['بنوك', 'تأمين', 'خدمات مالية', 'استثمار'])

const MIN_FACTORS = 3
const RECORD_YEARS = 5

const pct0 = (n: number) => `${Math.round(n)}%`
/** مضاعف بالعربية («1.6 مرة») لأن علامة × المجاورة للرقم تنقلب في سياق RTL. */
const x1 = (n: number) => `${n.toFixed(1)} مرة`

function verdictOf(points: number, max: number): Verdict {
  const r = points / max
  return r >= 0.8 ? 'good' : r >= 0.55 ? 'ok' : r >= 0.3 ? 'weak' : 'bad'
}

function factor(key: FactorKey, shown: string, points: number, max: number, note: string): Factor {
  return { key, label: FACTOR_LABEL[key], shown, points, max, verdict: verdictOf(points, max), note }
}

/** نسبة التوزيع من صافي الربح (آخر سنة مالية) — 25 نقطة. */
function payoutFactor(fin: FinRecord): Factor | null {
  const p = fin.val.payout
  const net = fin.ttm.net
  if (net != null && net <= 0) return factor('payout', 'خسارة', 0, 25, 'الشركة خاسرة: التوزيع لا تموّله الأرباح الجارية.')
  if (p == null || p < 0) return null
  if (p <= 60) return factor('payout', pct0(p), 25, 25, 'هامش واسع لإبقاء جزء من الأرباح للنمو أو لامتصاص تراجعها.')
  if (p <= 80) return factor('payout', pct0(p), 18, 25, 'نسبة معتادة للشركات الناضجة.')
  if (p <= 100) return factor('payout', pct0(p), 10, 25, 'التوزيع يستهلك معظم الأرباح؛ أي تراجع فيها يضغط عليه.')
  return factor('payout', pct0(p), 3, 25, 'التوزيع يفوق صافي الربح؛ يُموَّل من الاحتياطيات أو النقد أو الدين.')
}

/** النقد الموزَّع سنويًا بالدرهم: آخر توزيع سنوي للسهم × عدد الأسهم. */
function cashPaid(stock: Stock, fin: FinRecord): number | null {
  const shares = fin.own.shares
  if (!shares) return null
  const dps = fin.fy.find((y) => y.dps != null && y.dps > 0)?.dps ?? (getAnnualPs(stock) || null)
  return dps ? dps * shares : null
}

/** تغطية التدفق النقدي الحر للتوزيع — 25 نقطة. */
function fcfFactor(stock: Stock, fin: FinRecord): Factor | null {
  const fcf = fin.ttm.fcf
  const paid = cashPaid(stock, fin)
  if (fcf == null || paid == null) return null
  if (fcf <= 0) return factor('fcf', 'سالب', 0, 25, 'التدفق النقدي الحر سالب: التوزيع لا يغطيه النقد المتولّد من التشغيل.')
  const c = fcf / paid
  if (c >= 1.5) return factor('fcf', x1(c), 25, 25, 'النقد الحر يغطي التوزيع بفائض مريح.')
  if (c >= 1.1) return factor('fcf', x1(c), 18, 25, 'النقد الحر يغطي التوزيع بهامش محدود.')
  if (c >= 0.9) return factor('fcf', x1(c), 10, 25, 'النقد الحر يكاد يساوي التوزيع.')
  return factor('fcf', x1(c), 3, 25, 'النقد الحر أقل من التوزيع؛ الفارق يُموَّل من مصادر أخرى.')
}

/** المديونية: صافي الدين ÷ EBITDA، وإن غاب فالدين ÷ حقوق الملكية — 20 نقطة. */
function leverageFactor(fin: FinRecord): Factor | null {
  const { netDebt, de } = fin.bal
  const ebitda = fin.ttm.ebitda
  if (netDebt != null && netDebt <= 0) return factor('leverage', 'نقد صافٍ', 20, 20, 'النقد يفوق الدين.')
  if (netDebt != null && ebitda != null && ebitda > 0) {
    const r = netDebt / ebitda
    const shown = `${x1(r)} الأرباح التشغيلية`
    if (r <= 1) return factor('leverage', shown, 20, 20, 'دين منخفض قياسًا بالأرباح التشغيلية.')
    if (r <= 2.5) return factor('leverage', shown, 14, 20, 'دين معتدل.')
    if (r <= 4) return factor('leverage', shown, 8, 20, 'دين مرتفع ينافس التوزيع على النقد.')
    return factor('leverage', shown, 3, 20, 'دين مرتفع جدًا قياسًا بالأرباح التشغيلية.')
  }
  if (de == null) return null
  const shown = `دين/ملكية ${de.toFixed(2)}`
  if (de <= 0.5) return factor('leverage', shown, 20, 20, 'دين منخفض قياسًا بحقوق الملكية.')
  if (de <= 1) return factor('leverage', shown, 14, 20, 'دين معتدل.')
  if (de <= 2) return factor('leverage', shown, 8, 20, 'دين مرتفع.')
  return factor('leverage', shown, 3, 20, 'دين مرتفع جدًا قياسًا بحقوق الملكية.')
}

/**
 * نمو الإيرادات السنوي المركّب على آخر 4 سنوات متاحة — 15 نقطة.
 * قفزة تتجاوز 60% سنويًا تدل غالبًا على إعادة هيكلة أو إدراج حديث، فلا يُحكم بها.
 */
export function revenueCagr(fin: FinRecord): number | null {
  const rows = fin.fy.filter((y) => y.rev != null && y.rev > 0).slice(0, 5)
  if (rows.length < 2) return null
  const last = rows[0]!
  const first = rows[rows.length - 1]!
  const years = last.y - first.y
  if (years <= 0) return null
  const g = (Math.pow(last.rev! / first.rev!, 1 / years) - 1) * 100
  return Math.abs(g) > 60 ? null : g
}

function growthFactor(fin: FinRecord): Factor | null {
  const g = revenueCagr(fin)
  if (g == null) return null
  const shown = `${g >= 0 ? '+' : ''}${g.toFixed(1)}% سنويًا`
  if (g >= 8) return factor('growth', shown, 15, 15, 'إيرادات تنمو بقوة تدعم زيادة التوزيع مستقبلًا.')
  if (g >= 3) return factor('growth', shown, 11, 15, 'نمو معتدل في الإيرادات.')
  if (g >= 0) return factor('growth', shown, 7, 15, 'إيرادات شبه ثابتة.')
  return factor('growth', shown, 2, 15, 'إيرادات متراجعة تضغط على التوزيع مستقبلًا.')
}

/**
 * انتظام التوزيع في آخر 5 سنوات مالية — 15 نقطة بنسبة السنوات التي وُزّع فيها (من خمس دائمًا: السجل
 * القصير لشركة حديثة الإدراج لم يُختبر بعد)، وخصم 4 نقاط لكل خفض يتجاوز 10% ولم يُستعد في السنة التالية.
 * شرط الاستمرار لازم لأن TradingView ينسب الشرائح نصف السنوية إلى سنة دفعها فيتأرجح الرقم السنوي.
 */
function recordFactor(fin: FinRecord): Factor | null {
  const rows = fin.fy.slice(0, RECORD_YEARS)
  if (rows.length < 2) return null
  const dps = rows.map((y) => y.dps ?? 0)
  const paid = dps.filter((d) => d > 0).length
  let cuts = 0
  for (let i = 0; i < dps.length - 1; i++) {
    const before = dps[i + 1]!
    if (before <= 0 || dps[i]! >= before * 0.9) continue
    const recovered = i > 0 && dps[i - 1]! >= before * 0.9
    if (!recovered) cuts++
  }
  const points = Math.max(0, Math.round((15 * paid) / RECORD_YEARS) - 4 * cuts)
  const shown = `${paid} من آخر ${RECORD_YEARS} سنوات` + (cuts ? ` · ${cuts} خفض` : '')
  const note = cuts
    ? 'خُفِّض التوزيع ولم يُستعد في السنة التالية؛ التوزيع ليس ثابتًا.'
    : paid === RECORD_YEARS
      ? 'توزيع في كل السنوات الخمس دون خفض مستمر.'
      : rows.length < RECORD_YEARS
        ? 'سجل قصير (إدراج حديث أو بيانات ناقصة): انتظام التوزيع لم يُختبر بعد.'
        : 'سنوات بلا توزيع ضمن السنوات الخمس.'
  return factor('record', shown, points, 15, note)
}

export function gradeOf(score: number): Grade {
  return score >= 75 ? 'strong' : score >= 55 ? 'fair' : score >= 35 ? 'watch' : 'weak'
}

/** العائد الجاري: حقل العائد إن وُجد، وإلا التوزيع السنوي ÷ السعر. */
export function currentYield(stock: Stock): number | null {
  const y = parseYield(stock.div.yld)
  if (y != null) return y
  const annual = getAnnualPs(stock)
  return annual > 0 && stock.price ? (annual / stock.price) * 100 : null
}

/**
 * التصنيف الثلاثي الوصفي:
 * - دخل نقدي مستقر: عائد ≥ 4% ودرجة استدامة ≥ 60.
 * - توزيعات مرتفعة بمخاطر أعلى: درجة < 45، أو عائد ≥ 4% لا تسنده درجة ≥ 60، أو إيرادات متراجعة بدرجة < 60.
 * - نمو مع توزيعات مقبولة: ما سوى ذلك (عائد دون 4% بدرجة استدامة ≥ 45).
 */
export function classify(score: number, yieldPct: number, growth: number | null): Exclude<HealthClass, 'none' | 'insufficient'> {
  if (score < 45) return 'risk'
  if (yieldPct >= 4 && score >= 60) return 'stable'
  if (yieldPct >= 4 || (growth != null && growth < 0 && score < 60)) return 'risk'
  return 'growth'
}

export function dividendHealth(stock: Stock, fin: FinRecord | null): DividendHealth {
  const yieldPct = currentYield(stock)
  const base = { sym: stock.sym, yieldPct, factors: [] as Factor[], skipped: [] as FactorKey[], flags: [] as string[] }
  if (!yieldPct) return { ...base, score: null, grade: null, cls: 'none' }
  if (!fin) return { ...base, score: null, grade: null, cls: 'insufficient' }

  const financial = FINANCIAL_SECTORS.has(stock.sector)
  const skipped: FactorKey[] = financial ? ['fcf', 'leverage'] : []
  const factors = [
    payoutFactor(fin),
    financial ? null : fcfFactor(stock, fin),
    financial ? null : leverageFactor(fin),
    growthFactor(fin),
    recordFactor(fin),
  ].filter((f): f is Factor => f !== null)

  const flags: string[] = []
  for (const f of factors) {
    if (f.key === 'payout' && f.verdict === 'bad') flags.push(f.shown === 'خسارة' ? 'الشركة خاسرة في آخر 12 شهرًا' : 'التوزيع يفوق صافي الربح')
    if (f.key === 'fcf' && f.verdict === 'bad') flags.push(f.shown === 'سالب' ? 'تدفق نقدي حر سالب' : 'النقد الحر لا يغطي التوزيع')
    if (f.key === 'record' && f.shown.includes('خفض')) flags.push('خُفِّض التوزيع سابقًا')
  }

  if (factors.length < MIN_FACTORS) return { ...base, factors, skipped, flags, score: null, grade: null, cls: 'insufficient' }

  const got = factors.reduce((a, f) => a + f.points, 0)
  const max = factors.reduce((a, f) => a + f.max, 0)
  const score = Math.round((got / max) * 100)
  return {
    ...base,
    factors,
    skipped,
    flags,
    score,
    grade: gradeOf(score),
    cls: classify(score, yieldPct, revenueCagr(fin)),
  }
}

// ── نافذة الاستحقاق ──────────────────────────────────────────────────────────

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** يوم التداول السابق: يتخطى السبت والأحد والعطل الرسمية المعروفة (data/holidays.ts). */
export function prevTradingDay(d: Date): Date {
  const p = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)
  while (p.getDay() === 0 || p.getDay() === 6 || isMarketHoliday(iso(p))) p.setDate(p.getDate() - 1)
  return p
}

export interface Entitlement {
  /** آخر يوم شراء للاستحقاق (YYYY-MM-DD). */
  date: string
  /** مشتق من تاريخ الاستبعاد (يوم التداول السابق له) لا من الإفصاح. */
  derived: boolean
  days: number
  /** أضيق نافذة تنبيه يقع فيها الموعد: 7 أو 14 أو 30 يومًا. */
  window: 7 | 14 | 30 | null
}

/**
 * أقرب آخر يوم شراء قادم للاستحقاق. في سوقي دبي وأبوظبي: الاستحقاق T+0، والاستبعاد T+1، والتسوية T+2،
 * فإن غاب التاريخ المعلن يُشتق من الاستبعاد بيوم تداول واحد قبله، ويُعلَّم «تقديري».
 */
export function nextEntitlement(stock: Stock, today: Date = new Date()): Entitlement | null {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const cands: { d: Date; derived: boolean }[] = []
  const led = parseISO(stock.div.lastEnt)
  if (led) cands.push({ d: led, derived: false })
  // «آخر يوم شراء» المعلن يخصّ الاستبعاد الأساسي نفسه، فلا يُشتق منه ثانيةً (قد يختلف المشتق عنه إن
  // وقعت عطلة بينهما)؛ الشريحة القادمة لا تاريخ استحقاق معلنًا لها، فتُشتق دائمًا.
  const exDates = led ? [stock.div.nextExd] : [stock.div.exd, stock.div.nextExd]
  for (const ex of exDates) {
    const e = parseISO(ex ?? null)
    if (e) cands.push({ d: prevTradingDay(e), derived: true })
  }
  const next = cands.filter((c) => c.d >= start).sort((a, b) => a.d.getTime() - b.d.getTime())[0]
  if (!next) return null
  const days = Math.round((next.d.getTime() - start.getTime()) / 86400000)
  const window = days <= 7 ? 7 : days <= 14 ? 14 : days <= 30 ? 30 : null
  return { date: iso(next.d), derived: next.derived, days, window }
}

/** للعرض حين يغيب «آخر يوم شراء» المعلن: يُشتق من تاريخ الاستبعاد إن وُجد. */
export function derivedLastEnt(stock: Stock): string | null {
  if (stock.div.lastEnt) return null
  const e = parseISO(stock.div.exd)
  return e ? iso(prevTradingDay(e)) : null
}

