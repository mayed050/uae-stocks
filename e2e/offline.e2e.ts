import { test, expect } from './fixtures'

test('تعمل المنصة بلا اتصال بعد الزيارة الأولى', async ({ page, context, isMobile }) => {
  test.skip(isMobile, 'مرة واحدة تكفي')
  await page.goto('./')
  await expect(page.getByText('ديوا').first()).toBeVisible({ timeout: 15_000 })
  // ينتظر تفعيل Service Worker وسيطرته على الصفحة
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(page.getByText('ديوا').first()).toBeVisible({ timeout: 15_000 })

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByText('ديوا').first()).toBeVisible({ timeout: 15_000 })
  await context.setOffline(false)
})
