// الملخص الصباحي للتوزيعات: يقرأ public/data.json وpublic/financials.json ويطبع موضوع الرسالة ونصّها.
// يستخدم منطق الموقع نفسه (src/brief.ts ← dividendHealth.ts) عبر jiti، فلا تختلف الدرجات بين الموقع والبريد.
//
//   TZ=Asia/Dubai node scripts/morning-brief.mjs --symbols DEWA,EMAAR,FAB [--out brief]
//
// بلا --out يطبع JSON { subject, html, text } على المخرج القياسي؛ ومع --out يكتب brief.html وbrief.txt وbrief.subject.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : undefined
}

const jiti = createJiti(import.meta.url)
const { buildBrief } = await jiti.import(resolve(ROOT, 'src/brief.ts'))
const { parseDataset, FinancialsSchema } = await jiti.import(resolve(ROOT, 'src/data/schema.ts'))

const parsed = parseDataset(JSON.parse(readFileSync(resolve(ROOT, 'public/data.json'), 'utf8')))
if (!parsed.ok) {
  console.error(`data.json يخالف عقد البيانات:\n${parsed.error}`)
  process.exit(1)
}
let fin = {}
try {
  fin = FinancialsSchema.parse(JSON.parse(readFileSync(resolve(ROOT, 'public/financials.json'), 'utf8'))).stocks
} catch (e) {
  console.error(`financials.json تعذّرت قراءته (${e.message}) — يُرسل الملخص بلا درجات استدامة`)
}

const symbols = (arg('symbols') ?? '').split(/[,\s]+/).filter(Boolean)
const brief = buildBrief(parsed.data, fin, symbols, new Date())
const out = arg('out')
if (out) {
  writeFileSync(`${out}.html`, brief.html)
  writeFileSync(`${out}.txt`, brief.text)
  writeFileSync(`${out}.subject`, brief.subject)
  console.log(brief.text)
} else {
  console.log(JSON.stringify({ subject: brief.subject, html: brief.html, text: brief.text }))
}
