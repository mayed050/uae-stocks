// توزيعات الأرباح من المصدر الرسمي: جدول «ملخص توزيعات الأرباح» في موقع سوق دبي المالي.
// دوال نقية (لا شبكة ولا ملفات) لتُختبر — الجلب في update-data.mjs.
//
// لماذا سوق دبي وحده؟ فحصٌ من خوادم GitHub (probe.yml): صفحة سوق دبي تُجيب 200 بالجدول كاملًا في HTML
// المولَّد على الخادم، وصفحة سوق أبوظبي تُجيب 403 لخوادم مراكز البيانات.

import { stockKey } from './lib.mjs'

export const DFM_DIVIDENDS_URL = 'https://www.dfm.ae/investing/services/dividends-distribution-summary'
export const DFM_SOURCE_LABEL = 'ملخص توزيعات الأرباح — سوق دبي المالي'
const DISCLOSURE_LABEL = 'إفصاح الشركة على موقع سوق دبي المالي'

const DAY = 86400000
const days = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY)
/** نافذة مطابقة الحدث نفسه بين المصدرين (أيام): فرق التواريخ بين TradingView والسوق لا يتجاوز أيامًا. */
const MATCH_DAYS = 10

const strip = (h) =>
  h.replace(/<[^>]+>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** «17/03/2026» ← «2026-03-17»؛ و«--» أو أي صيغة أخرى ← null. */
export function dmyToIso(t) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((t ?? '').trim())
  if (!m) return null
  const [, d, mo, y] = m
  const iso = `${y}-${mo}-${d}`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

/**
 * نص المبلغ بالعربية: «6.2 Fils» ← «6.2 فلس»، «1 AED» ← «1 درهم»، «30.000 %» ← «30% من القيمة الاسمية».
 * النسبة لا تُحوَّل إلى درهم لأن القيمة الاسمية تختلف بين الشركات. «--» ← null.
 */
export function dfmAmount(t) {
  const s = (t ?? '').trim()
  let m = /^([\d.]+)\s*Fils$/i.exec(s)
  if (m) return { text: `${+m[1]} فلس`, aed: +m[1] / 100 }
  m = /^([\d.]+)\s*AED$/i.exec(s)
  if (m) return { text: `${+m[1]} درهم`, aed: +m[1] }
  m = /^([\d.]+)\s*%$/.exec(s)
  if (m) return { text: `${+m[1]}% من القيمة الاسمية`, aed: null }
  return null
}

/**
 * صفوف الجدول من HTML الصفحة. كل خلية تحمل data-label، فيُقرأ الصف بأسماء الأعمدة لا بمواضعها.
 * يُرجع [{ code, agm, led, exd, rec, pay, amount, url, ledValid }]. ledValid: آخر يوم شراء يسبق الاستبعاد
 * بأيام قليلة (في الجدول صفوف غير متسقة، مثل استحقاق بعد الاستبعاد) — وإلا لا يُعتمد.
 */
export function parseDfmDividends(html) {
  const rows = []
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = {}
    for (const td of tr[1].matchAll(/<td[^>]*data-label="([^"]+)"[^>]*>([\s\S]*?)<\/td>/g)) cells[td[1]] = td[2]
    if (!cells.Company || !cells['X-Dividend Date']) continue
    const href = /href="(https:\/\/[^"]+)"/.exec(cells.Company)?.[1] ?? null
    const row = {
      code: strip(cells.Company),
      agm: dmyToIso(strip(cells['AGM Date'] ?? '')),
      led: dmyToIso(strip(cells['Entitlement Date'] ?? '')),
      exd: dmyToIso(strip(cells['X-Dividend Date'])),
      rec: dmyToIso(strip(cells['Settlement Date'] ?? '')),
      pay: dmyToIso(strip(cells['Payment Date'] ?? '')),
      amount: dfmAmount(strip(cells.Dividend ?? '')),
      url: href,
    }
    if (!row.code || !row.exd) continue
    row.ledValid = Boolean(row.led && row.led < row.exd && days(row.exd, row.led) <= 5)
    rows.push(row)
  }
  return rows
}

/** رمز السهم في سوق دبي (MASHREQ ← MASQ عبر حقل tradingview)، أو null لسهم أبوظبي. */
export const dfmCode = (s) => (s.ex === 'DFM' ? stockKey(s).replace(/^DFM-/, '') : null)

const srcOf = (row, today) => ({ url: row.url ?? DFM_DIVIDENDS_URL, label: row.url ? DISCLOSURE_LABEL : DFM_SOURCE_LABEL, asof: today })

/**
 * يدمج صفوف سوق دبي الرسمية لسهم واحد في سجل توزيعه. الرسمي يعلو على الآلي (TradingView) ولا يطغى على اليدوي:
 * - الحدث نفسه (استبعاد ضمن 10 أيام): تُملأ الحقول الفارغة (آخر يوم شراء، إغلاق السجل، الجمعية)؛ والقيمة الآلية
 *   المخالفة تُصحَّح؛ واليدوية المخالفة تبقى ويُرفع تعارض. ما طابق الرسمي يُزال من «يلزم التحقق» ويُربط بالمصدر.
 * - حدث رسمي أحدث (ماضٍ) لم يصل بعد: يحلّ محل الأخير إن كان الأخير آليًا أو فارغًا، وإلا تعارض.
 * - حدث رسمي قادم: يُكتب في خانة الشريحة القادمة ما لم يكن فيها قادم يدوي مختلف.
 * يُرجع { div, changes, conflicts }.
 */
export function applyOfficialDfm(div, rows, today) {
  const out = { ...div }
  const changes = []
  const conflicts = []
  const auto = new Set(div.auto?.fields ?? [])
  if (!rows.length) return { div, changes, conflicts }
  const sorted = [...rows].sort((a, b) => b.exd.localeCompare(a.exd))

  const fill = (row) => {
    if (row.ledValid && !out.lastEnt) { out.lastEnt = row.led; changes.push({ kind: 'filled', field: 'lastEnt', value: row.led }) }
    if (row.rec && row.rec >= row.exd && !out.rec) { out.rec = row.rec; changes.push({ kind: 'filled', field: 'rec', value: row.rec }) }
    if (row.agm && !out.agm) out.agm = row.agm
  }

  // 1) الحدث الأخير المعروض
  const match = out.exd ? sorted.find((r) => Math.abs(days(r.exd, out.exd)) <= MATCH_DAYS) : null
  if (match) {
    let agrees = true
    for (const [field, official] of [['exd', match.exd], ['pay', match.pay]]) {
      if (!official || out[field] === official) continue
      if (auto.has(field) || !out[field]) {
        changes.push({ kind: 'corrected', field, from: out[field], value: official })
        out[field] = official
      } else {
        conflicts.push({ field, manual: out[field], official })
        agrees = false
      }
    }
    // المبلغ: يُقارن فقط حين يُعلن بالفلس أو الدرهم (النسبة تحتاج القيمة الاسمية)
    if (match.amount?.aed != null && auto.has('ps')) {
      out.ps = match.amount.text
    }
    if (agrees) {
      fill(match)
      // ما طابق الرسمي لم يعد «يلزم التحقق»
      if (out.exd === match.exd) auto.delete('exd')
      if (match.pay && out.pay === match.pay) auto.delete('pay')
      if (match.amount?.aed != null) auto.delete('ps')
      if (!out.src) out.src = srcOf(match, today)
    }
  } else {
    // 2) حدث رسمي أحدث من الأخير المعروض ومضى تاريخه
    const newer = sorted.find((r) => r.exd < today && (!out.exd || r.exd > out.exd))
    if (newer) {
      if (!out.exd || auto.has('exd')) {
        Object.assign(out, { exd: newer.exd, pay: newer.pay, lastEnt: null, rec: null, agm: null })
        if (newer.amount) out.ps = newer.amount.text
        ;['exd', 'pay', 'ps'].forEach((f) => auto.delete(f))
        out.src = srcOf(newer, today)
        fill(newer)
        changes.push({ kind: 'new', field: 'exd', value: newer.exd })
      } else {
        conflicts.push({ field: 'exd', manual: out.exd, official: newer.exd })
      }
    }
  }

  // 3) حدث رسمي قادم
  const next = sorted.filter((r) => r.exd >= today).at(-1)
  if (next && next.exd !== out.exd) {
    if (out.nextExd && out.nextExd !== next.exd && !auto.has('nextExd')) {
      conflicts.push({ field: 'nextExd', manual: out.nextExd, official: next.exd })
    } else if (out.nextExd !== next.exd || auto.has('nextExd')) {
      out.nextExd = next.exd
      if (next.pay) out.nextPay = next.pay
      else delete out.nextPay
      if (next.amount) out.nextPs = next.amount.text
      ;['nextExd', 'nextPay', 'nextPs'].forEach((f) => auto.delete(f))
      changes.push({ kind: 'upcoming', field: 'nextExd', value: next.exd })
    }
  }

  if (auto.size) out.auto = { ...div.auto, fields: [...auto].sort() }
  else delete out.auto
  return { div: out, changes, conflicts }
}
