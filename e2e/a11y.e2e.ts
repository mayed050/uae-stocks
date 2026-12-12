import AxeBuilder from '@axe-core/playwright'
import { test, expect, setTheme } from './fixtures'

const ROUTES = ['./', './#/screener', './#/dividends', './#/sustainability', './#/financials', './#/compare', './#/portfolio', './#/?stock=DEWA']

for (const theme of ['light', 'dark'] as const) {
  for (const route of ROUTES) {
    test(`axe بلا مخالفات WCAG A/AA — ${theme} ${route}`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'فحص الوصولية مرة واحدة على سطح المكتب')
      await setTheme(page, theme)
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      if (route.includes('stock=')) await page.getByRole('dialog').waitFor()
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      const summary = violations.map((v) => `${v.id} (${v.impact}) × ${v.nodes.length}: ${v.nodes[0]?.target.join(' ')}`)
      expect(summary).toEqual([])
    })
  }
}
