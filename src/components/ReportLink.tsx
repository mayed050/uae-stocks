import type { ReactNode } from 'react'
import { reportUrl } from '@/errorLog'

/**
 * رابط «الإبلاغ عن مشكلة»: يُبنى عند الضغط لا عند الرسم، فيحمل آخر الأخطاء المسجّلة حتى تلك التي
 * وقعت بعد ظهور الرابط. يفتح نموذج GitHub معبّأً، والزائر هو من يقرّر إرساله.
 */
export default function ReportLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <a
      className={className}
      href={reportUrl()}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.currentTarget.href = reportUrl()
      }}
    >
      {children}
    </a>
  )
}
