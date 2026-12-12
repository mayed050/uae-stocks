// أرشيف التوزيعات التاريخي (public/dividends-history.json): يتراكم مع كل تحديث يومي ولا يُحذف منه شيء.
// السبب: data.json يحفظ آخر توزيع والقادم فقط، فيضيع تاريخ كل توزيع يحلّ محله؛ وجدول سوق دبي الرسمي يعرض
// السنة الجارية وحدها، فما لم يُؤرشف قبل تحوّله إلى السنة التالية يختفي من المصدر.
// دوال نقية — الجلب والكتابة في update-data.mjs.

import { psAed } from './lib.mjs'

const DAY = 86400000
const days = (a, b) => Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / DAY))
/** حدثان بفارق استبعاد ≤ 5 أيام هما التوزيع نفسه من مصدرين (TradingView يخطئ أحيانًا بيوم أو يومين). */
const SAME_EVENT_DAYS = 5
const FIELDS = ['led', 'rec', 'pay', 'agm', 'ps', 'aed', 'url']

/** مبلغ بالدرهم من نص المبلغ — إلا النسبة المئوية (من القيمة الاسمية) فلا تُحوَّل. */
const aedOf = (ps) => (ps && !ps.includes('%') ? psAed(ps) : null)

/** أحداث سجل توزيع السهم كما في data.json: الأخير المعروض والقادم إن وُجد. */
export function eventsFromDiv(div) {
  const out = []
  const autoFields = new Set(div.auto?.fields ?? [])
  if (div.exd) {
    out.push({
      exd: div.exd, led: div.lastEnt ?? null, rec: div.rec ?? null, pay: div.pay ?? null, agm: div.agm ?? null,
      ps: div.ps ?? null, aed: aedOf(div.ps), src: 'site', url: div.src?.url ?? null, verified: !autoFields.has('exd'),
    })
  }
  if (div.nextExd) {
    const ps = div.nextPs ?? null
    out.push({
      exd: div.nextExd, led: null, rec: null, pay: div.nextPay ?? null, agm: null,
      ps, aed: aedOf(ps), src: 'site', url: null, verified: !autoFields.has('nextExd'),
    })
  }
  return out
}

/** أحداث من صفوف جدول رسمي (parseDfmDividends / parseAdxDividends). src: dfm أو adx. */
export function eventsFromOfficialRows(rows, src = 'dfm') {
  return rows.map((r) => ({
    exd: r.exd, led: r.ledValid ? r.led : null, rec: r.rec && r.rec >= r.exd ? r.rec : null, pay: r.pay ?? null, agm: r.agm ?? null,
    ps: r.amount?.text ?? null, aed: r.amount?.aed ?? null, src, url: r.url ?? null, verified: true,
  }))
}

/**
 * يدمج أحداثًا جديدة في سجل سهم واحد دون حذف شيء:
 * - الحدث نفسه (استبعاد ضمن 5 أيام): يُكمَّل الناقص؛ والرسمي (dfm) يعلو على قيم المنصة عند الاختلاف،
 *   ولا يُستبدل رسمي بغير رسمي.
 * - حدث جديد: يُضاف. السجل مرتّب من الأحدث إلى الأقدم. يُرجع { list, added, updated }.
 */
export function mergeEvents(list, incoming) {
  const out = list.map((e) => ({ ...e }))
  let added = 0
  let updated = 0
  for (const ev of incoming) {
    if (!ev.exd) continue
    const same = out.find((e) => days(e.exd, ev.exd) <= SAME_EVENT_DAYS)
    if (!same) {
      out.push({ ...ev })
      added++
      continue
    }
    const before = JSON.stringify(same)
    const official = ev.src !== 'site'
    const wasOfficial = same.src !== 'site'
    if (official && !wasOfficial) {
      // الرسمي يحلّ محل قيم المنصة، ويُبقي ما ليس عنده
      for (const f of ['exd', ...FIELDS]) if (ev[f] != null) same[f] = ev[f]
      same.src = ev.src
    } else {
      for (const f of FIELDS) if (same[f] == null && ev[f] != null) same[f] = ev[f]
    }
    same.verified = same.verified || ev.verified
    if (JSON.stringify(same) !== before) updated++
  }
  out.sort((a, b) => b.exd.localeCompare(a.exd))
  return { list: out, added, updated }
}

/**
 * يحدّث الأرشيف كله: أحداث المنصة لكل سهم، والصفوف الرسمية لمن يطابق رمزه.
 * store: { updated, events: { SYM: [...] } }؛ officialBySym: { SYM: rows }. يُرجع { store, added, updated }.
 */
export function updateArchive(store, stocks, officialBySym, nowIso, src = 'dfm') {
  const events = { ...(store?.events ?? {}) }
  let added = 0
  let updated = 0
  for (const s of stocks) {
    const incoming = [...eventsFromOfficialRows(officialBySym[s.sym] ?? [], src), ...eventsFromDiv(s.div)]
    if (!incoming.length && !events[s.sym]) continue
    const m = mergeEvents(events[s.sym] ?? [], incoming)
    if (m.list.length) events[s.sym] = m.list
    added += m.added
    updated += m.updated
  }
  const sorted = Object.fromEntries(Object.keys(events).sort().map((k) => [k, events[k]]))
  return { store: { updated: nowIso, events: sorted }, added, updated }
}

/** توافق مع الاستدعاءات القائمة. */
export const eventsFromDfmRows = (rows) => eventsFromOfficialRows(rows, 'dfm')
