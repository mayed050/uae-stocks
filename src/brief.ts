/**
 * الملخص الصباحي للتوزيعات (بريد إلكتروني): منطق نقي يبني موضوع الرسالة ونصّها HTML من البيانات نفسها
 * التي يعرضها الموقع — بالدوال نفسها (dividendHealth، nextEntitlement)، فلا تختلف الدرجة أو التاريخ بين
 * الموقع والبريد. يُشغَّل من scripts/morning-brief.mjs.
 */
import type { Dataset, FinRecord, Stock } from './data'
import { CLASS_LABEL, GRADE_LABEL, dividendHealth, nextEntitlement } from './dividendHealth'
import type { DividendHealth, Entitlement } from './dividendHealth'

export interface BriefRow {
  s: Stock
  h: DividendHealth
  e: Entitlement | null
}

export interface Brief {
  subject: string
  html: string
  /** نص بديل مختصر (للمعاينة في صندوق الوارد وللسجلات). */
  text: string
  portfolio: BriefRow[]
  market: BriefRow[]
}

export const SITE_URL = 'https://mayed050.github.io/uae-stocks/'
const MARKET_WINDOW = 7

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const nameOf = (s: Stock) => s.name.split('—')[0]?.trim() ?? s.sym

function whenLabel(days: number): string {
  if (days === 0) return 'اليوم'
  if (days === 1) return 'غدًا'
  if (days === 2) return 'بعد يومين'
  return days <= 10 ? `بعد ${days} أيام` : `بعد ${days} يومًا`
}

const dateAr = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('ar-AE', { weekday: 'long', day: 'numeric', month: 'long' })

/** المبلغ المعني بالموعد: إن سبق الموعدُ الاستبعادَ الأساسي فهو له (آخر توزيع معلن)، وإلا فللشريحة القادمة. */
function amountFor(s: Stock, e: Entitlement | null): string {
  const forMain = !e || !s.div.nextExd || (s.div.exd != null && e.date < s.div.exd)
  return (forMain ? s.div.ps : (s.div.nextPs ?? s.div.ps)) ?? '—'
}

const CLASS_COLOR: Record<string, string> = { stable: '#137651', growth: '#0067c6', risk: '#c4001c', insufficient: '#58657d', none: '#58657d' }
const WINDOW_COLOR: Record<number, string> = { 7: '#c4001c', 14: '#905d00', 30: '#0067c6' }

function healthCell(h: DividendHealth): string {
  const cls = `<span style="color:${CLASS_COLOR[h.cls]};font-weight:700">${CLASS_LABEL[h.cls]}</span>`
  const score = h.score != null && h.grade ? ` · ${h.score}/100 (${GRADE_LABEL[h.grade]})` : ''
  const flags = h.flags.length ? `<br><span style="color:#905d00;font-size:12px">⚠ ${esc(h.flags.join('، '))}</span>` : ''
  return cls + score + flags
}

function entCell(e: Entitlement | null, s: Stock): string {
  if (!e) return s.div.exd ? `<span style="color:#58657d">لا موعد قادم معلن · آخر استبعاد ${s.div.exd}</span>` : '<span style="color:#58657d">لا موعد معلن</span>'
  const badge = e.window ? ` <span style="color:${WINDOW_COLOR[e.window]};font-weight:700">● خلال ${e.window} يومًا</span>` : ''
  const est = e.derived ? ' <span style="color:#905d00;font-size:12px">(تقديري)</span>' : ''
  return `<b>${whenLabel(e.days)}</b> — ${dateAr(e.date)}${est}${badge}`
}

function table(rows: BriefRow[], withEnt: boolean): string {
  const th = (t: string) => `<th style="text-align:right;padding:8px;border-bottom:2px solid #dde5f0;font-size:12px;color:#52647e">${t}</th>`
  const td = (t: string) => `<td style="padding:8px;border-bottom:1px solid #dde5f0;vertical-align:top">${t}</td>`
  const head = `<tr>${th('السهم')}${withEnt ? th('آخر يوم شراء للاستحقاق') : ''}${th('التوزيع')}${th('العائد')}${th('الاستدامة')}</tr>`
  const body = rows
    .map(({ s, h, e }) =>
      `<tr>${td(`<b>${esc(nameOf(s))}</b><br><span style="color:#52647e;font-size:12px">${s.sym} · ${s.ex}</span>`)}` +
      `${withEnt ? td(entCell(e, s)) : ''}${td(esc(amountFor(s, e)))}${td(h.yieldPct != null ? `${h.yieldPct.toFixed(1)}%` : '—')}${td(healthCell(h))}</tr>`,
    )
    .join('')
  return `<table style="border-collapse:collapse;width:100%;font-size:14px">${head}${body}</table>`
}

/**
 * يبني الملخص: قسم للمحفظة (كل رموزها بموعدها القادم أيًّا كان بعده)، وقسم لبقية السوق (آخر يوم شراء خلال 7 أيام).
 * symbols: رموز المحفظة كما في الموقع (DEWA، EMAAR…)؛ الرموز غير المعروفة تُذكر في التذييل.
 */
export function buildBrief(data: Dataset, fin: Record<string, FinRecord>, symbols: string[], today: Date = new Date()): Brief {
  const wanted = symbols.map((x) => x.trim().toUpperCase()).filter(Boolean)
  const bySym = new Map(data.stocks.map((s) => [s.sym, s]))
  const row = (s: Stock): BriefRow => ({ s, h: dividendHealth(s, fin[s.sym] ?? null), e: nextEntitlement(s, today) })

  const unknown = wanted.filter((x) => !bySym.has(x))
  const portfolio = wanted.filter((x) => bySym.has(x)).map((x) => row(bySym.get(x)!))
    .sort((a, b) => (a.e?.days ?? 9999) - (b.e?.days ?? 9999))
  const inPf = new Set(portfolio.map((r) => r.s.sym))
  const market = data.stocks
    .filter((s) => !inPf.has(s.sym))
    .map(row)
    .filter((r) => r.e && r.e.days <= MARKET_WINDOW)
    .sort((a, b) => a.e!.days - b.e!.days || (b.h.score ?? -1) - (a.h.score ?? -1))

  const pfSoon = portfolio.filter((r) => r.e && r.e.days <= MARKET_WINDOW).length
  const dayAr = today.toLocaleDateString('ar-AE', { weekday: 'long', day: 'numeric', month: 'long' })
  const subject =
    `ملخص التوزيعات — ${dayAr}: ` +
    (pfSoon || market.length
      ? [pfSoon && `${pfSoon} من محفظتك`, market.length && `${market.length} في السوق`].filter(Boolean).join(' و') + ` خلال ${MARKET_WINDOW} أيام`
      : 'لا مواعيد استحقاق قريبة')

  const updated = data.lastUpdated ? new Date(data.lastUpdated).toLocaleDateString('ar-AE', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const sec = (t: string) => `<h2 style="font-size:16px;margin:24px 0 8px;color:#0e1b30">${t}</h2>`
  const html =
    `<div dir="rtl" lang="ar" style="font-family:Tahoma,Arial,sans-serif;color:#0e1b30;max-width:760px">` +
    `<h1 style="font-size:19px;margin:0 0 4px">ملخص التوزيعات الصباحي</h1>` +
    `<p style="margin:0;color:#52647e;font-size:13px">${dayAr}${updated ? ` · بيانات ${updated}` : ''}</p>` +
    (portfolio.length
      ? sec('محفظتك') + table(portfolio, true)
      : sec('محفظتك') + '<p style="color:#52647e">لم تُحدَّد رموز للمحفظة.</p>') +
    sec(`بقية السوق — آخر يوم شراء خلال ${MARKET_WINDOW} أيام`) +
    (market.length ? table(market, true) : '<p style="color:#52647e">لا مواعيد استحقاق خلال الأيام السبعة القادمة.</p>') +
    (unknown.length ? `<p style="color:#905d00;font-size:12px">رموز غير موجودة في المنصة: ${esc(unknown.join('، '))}</p>` : '') +
    `<p style="margin-top:24px;font-size:12px;color:#52647e">«تقديري»: آخر يوم شراء مشتق من تاريخ الاستبعاد (يوم تداول قبله، متخطيًا العطل المعروفة) لأن التاريخ الرسمي غير متاح — الحالة الغالبة لأسهم سوق أبوظبي. ` +
    `الاستدامة وصف لبيانات TradingView المالية، وليست توصية بشراء أو بيع. تحقّق دائمًا من إفصاحات السوق الرسمية.</p>` +
    `<p style="font-size:13px"><a href="${SITE_URL}#/sustainability">صفحة استدامة التوزيعات</a> · <a href="${SITE_URL}#/dividends">تقويم التوزيعات</a></p>` +
    `</div>`

  const line = (r: BriefRow) => `- ${nameOf(r.s)} (${r.s.sym}): ${r.e ? `${whenLabel(r.e.days)} ${r.e.date}${r.e.derived ? ' تقديري' : ''}` : 'لا موعد'} · ${CLASS_LABEL[r.h.cls]}${r.h.score != null ? ` ${r.h.score}` : ''}`
  const text = [subject, '', 'محفظتك:', ...(portfolio.length ? portfolio.map(line) : ['- لا رموز']), '', `السوق خلال ${MARKET_WINDOW} أيام:`, ...(market.length ? market.map(line) : ['- لا مواعيد'])].join('\n')

  return { subject, html, text, portfolio, market }
}
