/**
 * سجلّ أخطاء محلي — بلا أي خدمة تتبّع خارجية.
 *
 * المنصة ثابتة على GitHub Pages ولا خادم لها، والزائر لا يُتتبَّع. لذلك تُحفظ آخر الأخطاء في متصفح
 * الزائر نفسه فقط (localStorage)، ولا تغادره إلا إن ضغط هو «الإبلاغ عن مشكلة»: فيُفتح نموذج Issue
 * في GitHub معبّأً بالصفحة ونوع المتصفح وآخر الأخطاء، يراجعه ويرسله بنفسه أو يتركه.
 */
import { readPref, writePref } from './storage'

export type LoggedError = { at: string; page: string; message: string; source?: string }

export const ERROR_LOG_KEY = 'uae-error-log'
const MAX_ENTRIES = 10
const MAX_MESSAGE = 300
export const ISSUES_URL = 'https://github.com/mayed050/uae-stocks/issues/new'

export function readErrors(): LoggedError[] {
  try {
    const parsed: unknown = JSON.parse(readPref(ERROR_LOG_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as LoggedError[]).filter((e) => e && typeof e.message === 'string') : []
  } catch {
    return []
  }
}

export function clearErrors(): void {
  writePref(ERROR_LOG_KEY, '[]')
}

function messageOf(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`
  if (typeof err === 'string') return err
  try {
    return JSON.stringify(err)
  } catch {
    return String(err)
  }
}

/** يسجّل خطأً واحدًا. الخطأ المكرر بنصه نفسه لا يُضاف مرتين متتاليتين (حلقات إعادة الرسم). */
export function logError(err: unknown, source?: string, now = new Date()): void {
  const message = messageOf(err).slice(0, MAX_MESSAGE)
  if (!message) return
  const list = readErrors()
  if (list[0]?.message === message) return
  const page = typeof window === 'undefined' ? '' : window.location.hash || '#/'
  list.unshift({ at: now.toISOString(), page, message, ...(source ? { source } : {}) })
  writePref(ERROR_LOG_KEY, JSON.stringify(list.slice(0, MAX_ENTRIES)))
}

/** يلتقط ما يفلت من React: أخطاء السكربت والوعود المرفوضة بلا معالج. يُستدعى مرة واحدة عند الإقلاع. */
export function installErrorLog(target: Window = window): void {
  target.addEventListener('error', (e) => {
    // خطأ تحميل مورد (صورة شعار محجوبة مثلًا) لا يحمل e.error ولا يعني عطلًا في المنصة
    if (!(e instanceof ErrorEvent)) return
    logError(e.error ?? e.message, e.filename ? 'script' : undefined)
  })
  target.addEventListener('unhandledrejection', (e) => logError(e.reason, 'promise'))
}

/** رابط Issue معبّأ مسبقًا. يبقى قصيرًا (حدود طول الرابط) ولا يحمل بيانات المحفظة. */
export function reportUrl(opts: { page?: string; userAgent?: string; errors?: LoggedError[] } = {}): string {
  const page = opts.page ?? (typeof window === 'undefined' ? '' : window.location.hash || '#/')
  const ua = opts.userAgent ?? (typeof navigator === 'undefined' ? '' : navigator.userAgent)
  const errors = (opts.errors ?? readErrors()).slice(0, 3)
  const lines = [
    '**ما الذي حدث؟**',
    '',
    '<!-- اكتب هنا ما كنت تفعله وما الذي ظهر -->',
    '',
    '---',
    `- الصفحة: \`${page}\``,
    `- المتصفح: \`${ua.slice(0, 160)}\``,
  ]
  if (errors.length) {
    lines.push('', '**آخر الأخطاء المسجّلة في المتصفح:**', '```')
    for (const e of errors) lines.push(`${e.at} ${e.page} ${e.message}`)
    lines.push('```')
  }
  const params = new URLSearchParams({ title: 'مشكلة في المنصة', body: lines.join('\n'), labels: 'bug' })
  return `${ISSUES_URL}?${params.toString()}`
}
