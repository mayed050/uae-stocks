// فحص مؤقت (للقراءة فقط): هل تجيب صفحتا توزيعات سوقي دبي وأبوظبي الرسميتان خوادم GitHub، وبكم صفًّا؟
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
const PAGES = [
  ['DFM-en', 'https://www.dfm.ae/investing/services/dividends-distribution-summary'],
  ['DFM-ar', 'https://www.dfm.ae/ar/investing/services/dividends-distribution-summary'],
  ['ADX-en', 'https://www.adx.ae/en/investors/investors-information/dividend-distribution'],
]
for (const [name, url] of PAGES) {
  try {
    const t0 = Date.now()
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'en' }, redirect: 'follow' })
    const html = await r.text()
    const rows = (html.match(/<tr[\s>]/g) ?? []).length
    const led = (html.match(/data-label="Entitlement Date"/g) ?? []).length
    const ldp = (html.match(/Last Date Participate/g) ?? []).length
    const cells = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].slice(0, 16).map((m) => m[1].replace(/<[^>]+>/g, '').trim()).join(' | ')
    console.log(`== ${name} status=${r.status} bytes=${html.length} ms=${Date.now() - t0} tr=${rows} dfmLED=${led} adxLDP=${ldp} final=${r.url}`)
    console.log(`   cells: ${cells.slice(0, 600)}`)
    console.log(`   challenge: ${/cf-chl|captcha|Access Denied|Just a moment/i.test(html)}`)
  } catch (e) {
    console.log(`== ${name} ERR ${e.message}`)
  }
}
