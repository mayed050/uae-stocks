import { beforeEach, describe, expect, it } from 'vitest'
import { ERROR_LOG_KEY, installErrorLog, logError, readErrors, reportUrl } from '@/errorLog'

describe('errorLog', () => {
  beforeEach(() => localStorage.clear())

  it('يسجّل الأحدث أولًا ويكتفي بعشرة', () => {
    for (let i = 0; i < 12; i++) logError(new Error(`e${i}`))
    const list = readErrors()
    expect(list).toHaveLength(10)
    expect(list[0]?.message).toBe('Error: e11')
  })

  it('لا يكرر الخطأ نفسه متتاليًا ويقصّ الرسائل الطويلة', () => {
    logError('x'.repeat(1000))
    logError('x'.repeat(1000))
    expect(readErrors()).toHaveLength(1)
    expect(readErrors()[0]?.message).toHaveLength(300)
  })

  it('يتحمّل سجلًا تالفًا في التخزين', () => {
    localStorage.setItem(ERROR_LOG_KEY, '{oops')
    expect(readErrors()).toEqual([])
    logError('بعد التلف')
    expect(readErrors()).toHaveLength(1)
  })

  it('يلتقط الوعود المرفوضة بلا معالج', () => {
    installErrorLog(window)
    const ev = new Event('unhandledrejection') as Event & { reason: unknown }
    ev.reason = new Error('رفض')
    window.dispatchEvent(ev)
    expect(readErrors()[0]).toMatchObject({ message: 'Error: رفض', source: 'promise' })
  })

  it('رابط البلاغ يحمل الصفحة وآخر ثلاثة أخطاء فقط', () => {
    const errors = [1, 2, 3, 4].map((n) => ({ at: 't', page: '#/p', message: `m${n}` }))
    const url = new URL(reportUrl({ page: '#/dividends', userAgent: 'UA', errors }))
    expect(url.origin + url.pathname).toBe('https://github.com/mayed050/uae-stocks/issues/new')
    const body = url.searchParams.get('body') ?? ''
    expect(body).toContain('#/dividends')
    expect(body).toContain('m3')
    expect(body).not.toContain('m4')
  })
})
