import { test as base, expect } from '@playwright/test'

/**
 * كل اختبار يفشل إن ظهر خطأ في الصفحة نفسها (استثناء غير معالج، أو console.error من كود المنصة).
 * يُستثنى ما ليس عطلًا في المنصة: شعارات الشركات من نطاق خارجي قد يحجبه المتصفح أو الشبكة.
 */
const IGNORED = [/s3-symbol-logo\.tradingview\.com/, /Failed to load resource/]

export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return
        const text = `${msg.text()} ${msg.location().url}`
        if (!IGNORED.some((re) => re.test(text))) errors.push(`console: ${msg.text()}`)
      })
      await use(errors)
      expect(errors, 'أخطاء ظهرت في الصفحة').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** يضبط المظهر قبل تحميل الصفحة (المفتاح الذي يقرؤه التطبيق). */
export async function setTheme(page: import('@playwright/test').Page, theme: 'light' | 'dark') {
  await page.addInitScript((t) => localStorage.setItem('theme_preference', t), theme)
}
