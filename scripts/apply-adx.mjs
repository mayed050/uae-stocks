// يطبّق جدول توزيعات سوق أبوظبي الرسمي على البيانات. موقع السوق يرفض خوادم GitHub (403)، فتجلب الصفحة مهمة
// مجدولة بـ Firecrawl وتمرّر HTML إلى هذا السكربت:
//
//   node scripts/apply-adx.mjs page.html
//
// يُحدّث public/data.json وsrc/data/seed.json وpublic/dividends-history.json بالمنطق المحافظ نفسه لسوق دبي:
// يُكمل آخر يوم شراء وإغلاق السجل والجمعية، ويصحّح الآلي، ولا يطغى على اليدوي (التعارضات تُطبع). التواريخ
// وحدها تؤخذ — الجدول يقرّب المبالغ. لا شيء يُكتب إن خالفت البيانات عقدها. رمز الخروج 2 إن لم يُقرأ أي صف.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import { parseAdxDividends, applyOfficial, adxCode, SOURCES } from './official.mjs'
import { updateArchive } from './history.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = resolve(ROOT, 'public/data.json')
const SEED = resolve(ROOT, 'src/data/seed.json')
const ARCHIVE = resolve(ROOT, 'public/dividends-history.json')

const file = process.argv[2]
if (!file) {
  console.error('الاستعمال: node scripts/apply-adx.mjs page.html')
  process.exit(1)
}
const rows = parseAdxDividends(readFileSync(file, 'utf8'))
if (!rows.length) {
  console.error('لا صفوف في جدول سوق أبوظبي — تغيّر شكل الصفحة أو لم تُجلب كاملة. لم يتغيّر شيء.')
  process.exit(2)
}

const today = new Date().toISOString().slice(0, 10)
const data = JSON.parse(readFileSync(DATA, 'utf8'))
const byCode = Object.groupBy(rows, (r) => r.code)
const bySym = {}
const conflicts = []
let filled = 0
let corrected = 0
for (const s of data.stocks) {
  const own = byCode[adxCode(s)]
  if (!own) continue
  bySym[s.sym] = own
  const m = applyOfficial(s.div, own, today, SOURCES.adx)
  s.div = m.div
  filled += m.changes.filter((c) => c.kind === 'filled').length
  corrected += m.changes.filter((c) => c.kind === 'corrected').length
  m.conflicts.forEach((c) => conflicts.push(`${s.sym}: ${c.field} يدوي ${c.manual} ↔ سوق أبوظبي ${c.official}`))
}

// تحقّق بعقد البيانات قبل الكتابة
const jiti = createJiti(import.meta.url)
const { parseDataset, DividendArchiveSchema } = await jiti.import(resolve(ROOT, 'src/data/schema.ts'))
const parsed = parseDataset(data)
if (!parsed.ok) {
  console.error(`البيانات بعد الدمج تخالف العقد — لم يُكتب شيء:\n${parsed.error}`)
  process.exit(1)
}
const prev = existsSync(ARCHIVE) ? JSON.parse(readFileSync(ARCHIVE, 'utf8')) : null
const a = updateArchive(prev, data.stocks, bySym, new Date().toISOString(), 'adx')
DividendArchiveSchema.parse(a.store)

const json = JSON.stringify(data, null, 2) + '\n'
writeFileSync(DATA, json)
if (existsSync(SEED)) writeFileSync(SEED, json)
writeFileSync(ARCHIVE, JSON.stringify(a.store, null, 1) + '\n')

console.log(`✓ سوق أبوظبي (رسمي): ${rows.length} صفًّا، ${Object.keys(bySym).length} سهمًا مطابقًا — أُكمل ${filled} تاريخًا، وصُحّح ${corrected}، والأرشيف +${a.added} حدثًا و${a.updated} اكتمل`)
if (conflicts.length) console.log(`تعارضات (أُبقيت القيمة اليدوية):\n${conflicts.join('\n')}`)
