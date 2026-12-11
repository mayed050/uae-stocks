import { Cpu, Target, Check, Coffee, Zap, Car, Plane, House, Sparkles, type LucideIcon } from 'lucide-react'

/** أيقونة كل هدف حياتي حسب معرّفه. */
const MILESTONE_ICON: Record<string, LucideIcon> = { coffee: Coffee, bills: Zap, fuel: Car, travel: Plane, rent: House }

export interface AdvisorOutput {
  title: string
  text: string
  rating: string
}

export interface LifestyleMilestone {
  id: string
  name: string
  desc: string
  pct: number
  unlocked: boolean
}

/** لوحة ذكاء المحفظة: مستشار «الفارابي» المحلي + خريطة أهداف الحياة المغطاة بالأرباح. */
export default function PortfolioIntel({
  advisorOutput,
  milestones,
}: {
  advisorOutput: AdvisorOutput
  milestones: LifestyleMilestone[]
}) {
  return (
    <div className="intel-grid">
      {/* 1. الفارابي: مستشار الاستثمار الذكي */}
      <div className="ai-advisor-card">
        <div className="ai-advisor-header">
          <span className="ai-pulse-dot" />
          <span>{advisorOutput.title}</span>
          <span className="pi-rating">
            {advisorOutput.rating}
          </span>
        </div>

        <p className="pi-text">
          {advisorOutput.text}
        </p>

        <div className="pi-foot">
          <span><Cpu size={11} className="ico" aria-hidden /> تشغيل محلي فوري</span>
          <span>تحليل التنويع القطاعي والعائد</span>
        </div>
      </div>

      {/* 2. خريطة أهداف الحياة المغطاة */}
      <div className="roadmap-card">
        <h3 className="panel-h pi-road-h">
          <Target size={16} className="ico" aria-hidden /> أهداف الحياة المغطاة بأرباح محفظتك
        </h3>

        <div className="pi-road-list">
          {milestones.map((m) => {
            const Icon = MILESTONE_ICON[m.id] ?? Sparkles
            return (
            <div
              key={m.id}
              className={`roadmap-item ${m.unlocked ? 'unlocked' : ''}`}
              title={m.desc}
            >
              <div className="pi-road-row">
                <Icon size={16} className="ico" color={m.unlocked ? 'var(--good)' : 'var(--muted)'} aria-hidden />
                <span className="pi-road-name">
                  {m.name}
                </span>
                <span className="pi-road-tag">
                  {m.unlocked ? <><Check size={11} className="ico" aria-hidden /> مغطى</> : `${m.pct}%`}
                </span>
              </div>
            </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
