import { test, expect } from './fixtures'

test('النظرة العامة تُحمَّل بالبيانات', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  // جدول/بطاقات الأسهم تظهر بعد جلب data.json
  await expect(page.getByText('ديوا').first()).toBeVisible({ timeout: 15_000 })
})

test('التنقّل بين الصفحات من شريط التنقّل', async ({ page, isMobile }) => {
  await page.goto('./')
  // «التوزيعات» اسمها واحد في الشريط الجانبي والشريط السفلي للجوال
  await page.getByRole('navigation').getByRole('link', { name: 'التوزيعات', exact: true }).first().click()
  await expect(page).toHaveURL(/#\/dividends/)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: isMobile ? 'المحفظة' : 'حاسبة المحفظة', exact: true }).first().click()
  await expect(page).toHaveURL(/#\/portfolio/)
})

test('رابط مباشر يفتح بطاقة السهم مع سجل التوزيعات ويُغلق بـ Escape', async ({ page }) => {
  await page.goto('./#/?stock=DEWA')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await expect(dialog.getByText('ديوا').first()).toBeVisible()
  await expect(dialog.getByText('سجل التوزيعات')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).not.toHaveURL(/stock=/)
})

test('صفحة غير موجودة تعرض رسالة ورابط العودة', async ({ page }) => {
  await page.goto('./#/no-such-page')
  await expect(page.getByRole('link', { name: /النظرة العامة/ }).first()).toBeVisible()
})

test('صفوف الجدول تُفتح بلوحة المفاتيح', async ({ page, isMobile }) => {
  test.skip(isMobile, 'لوحة المفاتيح على سطح المكتب')
  await page.goto('./#/sustainability')
  const firstRow = page.locator('button.cell-btn').first()
  await expect(firstRow).toBeVisible({ timeout: 15_000 })
  await firstRow.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
})
