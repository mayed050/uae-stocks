import { useState } from 'react'
import type { Stock } from '@/data'
import { parseYield, parseAmount } from '@/format'

const HEAT_MAX = 60

/** خريطة السوق الحرارية التفاعلية: تلوين الخلايا حسب العائد أو مكرر الربحية أو القيمة السوقية. */
export default function HeatmapSection({
  stocks,
  onOpen,
}: {
  stocks: Stock[]
  onOpen: (s: Stock) => void
}) {
  // التحكم بنوع خريطة السوق الحرارية
  const [heatmapMetric, setHeatmapMetric] = useState<'yield' | 'pe' | 'mcap'>('yield')

  // أكبر 60 شركة بالقيمة السوقية — الخريطة تفقد قابليتها للقراءة مع كامل السوق
  const top = [...stocks].sort((a, b) => (parseAmount(b.mcap) ?? 0) - (parseAmount(a.mcap) ?? 0)).slice(0, HEAT_MAX)
  // مقياس الألوان من الشركات المعروضة نفسها (لا يطغى عليه سهم صغير بعائد شاذ خارج الخريطة)
  const topMaxYield = Math.max(0, ...top.map((s) => parseYield(s.div.yld) ?? 0))
  const topMaxMcap = Math.max(0, ...top.map((s) => parseAmount(s.mcap) ?? 0))

  return (
    <>
      {/* العنوان في رأس اللوحة المطويّة (Overview) */}
      <div className="o-heat-head">
        <div className="o-toggle-container" role="group" aria-label="تلوين الخريطة حسب">
          <button
            className={'o-toggle-btn' + (heatmapMetric === 'yield' ? ' active' : '')}
            aria-pressed={heatmapMetric === 'yield'}
            onClick={() => setHeatmapMetric('yield')}
          >
            عائد التوزيعات (%)
          </button>
          <button
            className={'o-toggle-btn' + (heatmapMetric === 'pe' ? ' active' : '')}
            aria-pressed={heatmapMetric === 'pe'}
            onClick={() => setHeatmapMetric('pe')}
          >
            مكرر الربحية (P/E)
          </button>
          <button
            className={'o-toggle-btn' + (heatmapMetric === 'mcap' ? ' active' : '')}
            aria-pressed={heatmapMetric === 'mcap'}
            onClick={() => setHeatmapMetric('mcap')}
          >
            القيمة السوقية
          </button>
        </div>
      </div>

      <div className="heatmap o-heat-grid">
        {top.map((s) => {
          let cellBg = 'var(--chip)'
          let labelText = '—'
          let titleText = `${s.name} (${s.sym})`

          if (heatmapMetric === 'yield') {
            const y = parseYield(s.div.yld)
            labelText = s.div.yld ?? '—'
            titleText += ` — عائد نقدي: ${s.div.yld ?? 'غير معلن'}`
            if (y !== null && topMaxYield > 0) {
              const ratio = y / topMaxYield
              cellBg = `color-mix(in srgb, var(--good) ${Math.round((0.15 + ratio * 0.75) * 100)}%, transparent)` // تدرج أخضر للتوزيعات
            }
          }
          else if (heatmapMetric === 'pe') {
            labelText = s.pe !== null ? `P/E ${s.pe.toFixed(1)}` : '—'
            titleText += ` — مكرر ربحية: ${s.pe !== null ? s.pe.toFixed(1) : 'يلزم تحقق'}`
            if (s.pe !== null && s.pe > 0) {
              if (s.pe <= 8) cellBg = 'color-mix(in srgb, var(--good) 90%, transparent)' // مكرر ممتاز ورخيص (أخضر داكن)
              else if (s.pe <= 15) cellBg = 'color-mix(in srgb, var(--good) 45%, transparent)' // مكرر جيد ومتوازن (أخضر فاتح)
              else if (s.pe <= 22) cellBg = 'color-mix(in srgb, var(--warn) 45%, transparent)' // مكرر مرتفع نوعا ما (برتقالي فاتح)
              else cellBg = 'color-mix(in srgb, var(--bad) 65%, transparent)' // مكرر متضخم (أحمر ناعم)
            }
          }
          else if (heatmapMetric === 'mcap') {
            const mc = parseAmount(s.mcap)
            labelText = s.mcap ?? '—'
            titleText += ` — القيمة السوقية: ${s.mcap ?? 'غير متوفرة'}`
            if (mc !== null && topMaxMcap > 0) {
              const ratio = mc / topMaxMcap
              cellBg = `color-mix(in srgb, var(--brand) ${Math.round((0.15 + ratio * 0.75) * 100)}%, transparent)` // تدرج أزرق للقيمة السوقية
            }
          }

          return (
            <button
              key={s.sym}
              className="heat-cell"
              onClick={() => onOpen(s)}
              style={{ background: cellBg }}
              title={titleText}
            >
              <span className="heat-sym">{s.sym}</span>
              <span className="heat-y">{labelText}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
