import { defineConfig, devices } from '@playwright/test'

/**
 * اختبارات من طرف إلى طرف على نسخة البناء الفعلية (vite preview): التنقّل، بطاقة السهم، لوحة المفاتيح،
 * الوصولية (axe) والعمل بلا اتصال. في CI يُبنى الموقع بمسار GitHub Pages (/uae-stocks/) كما يُنشر.
 */
const BASE_PATH = process.env.GITHUB_ACTIONS ? '/uae-stocks/' : '/'
const PORT = 4175

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE_PATH}`,
    locale: 'ar-AE',
    timezoneId: 'Asia/Dubai',
    // بلا حركات انتقال: فحص التباين أثناء ظهور النافذة تدريجيًا يقرأ ألوانًا نصف شفافة فيفشل عشوائيًا
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    // يتيح تشغيلها محليًا بمتصفح Chromium مثبّت مسبقًا بدل تنزيل نسخة Playwright
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
