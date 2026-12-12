import { useEffect, useRef, useState } from 'react'
import { Download, Upload, Link2, ListChecks } from 'lucide-react'
import { usePortfolioStore } from '@/store'
import { fromFile, fromShareParam, symbolsOf, toFile, toShareParam } from '@/portfolioFile'
import type { PortfolioData } from '@/portfolioFile'

/** معامل pf من رابط المشاركة (#/portfolio?pf=…) إن وُجد. */
function shareParamFromUrl(): string | null {
  const q = window.location.hash.split('?')[1]
  return q ? new URLSearchParams(q).get('pf') : null
}

/** يزيل pf من الرابط بعد قراءته، فلا يُعرض عرض الاستيراد ثانيةً عند التحديث. */
function clearShareParam() {
  const [path, q] = window.location.hash.split('?')
  if (!q) return
  const params = new URLSearchParams(q)
  params.delete('pf')
  const rest = params.toString()
  history.replaceState(history.state, '', `${window.location.pathname}${window.location.search}${path}${rest ? `?${rest}` : ''}`)
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/**
 * نقل المحفظة بين الأجهزة: نسخة احتياطية (ملف JSON)، واستيرادها، ورابط مشاركة يفتحها في جهاز آخر،
 * ونسخ الرموز للملخص الصباحي. الاستيراد لا يستبدل المحفظة الحالية إلا بعد تأكيد صريح.
 */
export default function PortfolioBackup() {
  const portfolio = usePortfolioStore((s) => s.portfolio)
  const goal = usePortfolioStore((s) => s.goal)
  const replaceAll = usePortfolioStore((s) => s.replaceAll)
  const fileRef = useRef<HTMLInputElement>(null)
  // رابط مشاركة: يُقرأ مرة واحدة عند التركيب ويُعرض الاستيراد للتأكيد بدل الاستبدال الصامت
  const [fromLink] = useState(() => {
    const p = shareParamFromUrl()
    return p ? { data: fromShareParam(p) } : null
  })
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(() =>
    fromLink && !fromLink.data ? { text: 'رابط المشاركة تالف أو غير صالح؛ لم يتغيّر شيء في محفظتك.', bad: true } : null,
  )
  const [pending, setPending] = useState<{ data: PortfolioData; from: 'file' | 'link' } | null>(() =>
    fromLink?.data ? { data: fromLink.data, from: 'link' } : null,
  )
  useEffect(() => {
    if (fromLink) clearShareParam()
  }, [fromLink])

  const current: PortfolioData = { portfolio, goal }

  const download = () => {
    const blob = new Blob([toFile(current)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `محفظة-التوزيعات-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg({ text: 'نُزّلت نسخة احتياطية من محفظتك.' })
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      setPending({ data: fromFile(await f.text()), from: 'file' })
      setMsg(null)
    } catch (e) {
      setMsg({ text: (e as Error).message, bad: true })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const shareLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/portfolio?pf=${toShareParam(current)}`
    setMsg((await copy(url)) ? { text: 'نُسخ رابط المشاركة — افتحه في جهازك الآخر لنقل المحفظة.' } : { text: 'تعذّر النسخ؛ اسمح للمتصفح بالوصول إلى الحافظة.', bad: true })
  }

  const copySymbols = async () => {
    const s = symbolsOf(current)
    setMsg((await copy(s)) ? { text: `نُسخت الرموز: ${s}` } : { text: `الرموز: ${s}` })
  }

  const confirm = () => {
    if (!pending) return
    replaceAll(pending.data.portfolio, pending.data.goal)
    setMsg({ text: `استُبدلت المحفظة (${pending.data.portfolio.length} أسهم).` })
    setPending(null)
  }

  return (
    <section className="panel pb-panel" aria-labelledby="pb-h">
      <h2 id="pb-h" className="panel-h">نقل المحفظة ونسخها احتياطيًا</h2>
      <p className="pb-note">المحفظة محفوظة في هذا المتصفح وحده. نزّل نسخة احتياطية، أو انسخ رابطًا يفتحها في جهاز آخر.</p>

      {pending && (
        <div className="pb-confirm" role="alert">
          <p>
            {pending.from === 'link' ? 'رابط المشاركة يحمل' : 'الملف يحمل'} محفظة من <b>{pending.data.portfolio.length}</b> أسهم
            ({pending.data.portfolio.map((h) => h.sym).join('، ')}). استبدال محفظتك الحالية ({portfolio.length} أسهم) بها؟
          </p>
          <div className="pb-actions">
            <button className="chip pb-primary" onClick={confirm}>استبدال المحفظة</button>
            <button className="chip" onClick={() => setPending(null)}>إلغاء</button>
          </div>
        </div>
      )}

      <div className="pb-actions">
        <button className="chip" onClick={download} disabled={!portfolio.length}><Download size={14} className="ico" aria-hidden /> تنزيل نسخة احتياطية</button>
        <button className="chip" onClick={() => fileRef.current?.click()}><Upload size={14} className="ico" aria-hidden /> استيراد ملف</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="ملف المحفظة" onChange={(e) => void onFile(e.target.files?.[0])} />
        <button className="chip" onClick={() => void shareLink()} disabled={!portfolio.length}><Link2 size={14} className="ico" aria-hidden /> نسخ رابط المشاركة</button>
        <button className="chip" onClick={() => void copySymbols()} disabled={!portfolio.length}><ListChecks size={14} className="ico" aria-hidden /> نسخ الرموز</button>
      </div>
      <p className={'pb-msg' + (msg?.bad ? ' bad' : '')} role="status" aria-live="polite">{msg?.text ?? ''}</p>
    </section>
  )
}
