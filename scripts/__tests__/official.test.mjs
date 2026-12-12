import { describe, it, expect } from 'vitest'
import { parseDfmDividends, parseAdxDividends, dmyToIso, dfmAmount, dfmCode, adxCode, applyOfficial, applyOfficialDfm, DFM_DIVIDENDS_URL, SOURCES } from '../official.mjs'

/** صف بنية جدول سوق دبي: خلايا تحمل data-label، واسم الشركة رابط إلى الإفصاح أحيانًا. */
const tr = ({ code, url, agm = '--', led, exd, rec = '--', amount = '--', pay = '--' }) =>
  `<tr><td data-label="No">1</td><td data-label="Company"><span>${url ? `<a href="${url}"><span>${code}</span></a>` : code}</span></td>` +
  `<td data-label="AGM Date"><span class="num">${agm}</span></td><td data-label="Entitlement Date"><span class="num">${led}</span></td>` +
  `<td data-label="X-Dividend Date"><span class="num">${exd}</span></td><td data-label="Settlement Date"><span class="num">${rec}</span></td>` +
  `<td data-label="Dividend"><span class="num">${amount} </span></td><td data-label="Payment Date"><span class="num">${pay}</span></td></tr>`
const page = (...rows) => `<table><thead><tr><th>No</th><th>Company</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table>`

const DOC = 'https://feeds.dfm.ae/documents/2026/Aug/12/x/AGM.pdf'

describe('parseDfmDividends', () => {
  it('يقرأ الصف بأسماء الأعمدة ويحوّل التواريخ والمبلغ والرابط', () => {
    const rows = parseDfmDividends(page({ code: 'DEWA', url: DOC, agm: '12/08/2026', led: '14/10/2026', exd: '15/10/2026', rec: '16/10/2026', amount: '6.2 Fils', pay: '28/10/2026' }))
    expect(rows).toEqual([{ code: 'DEWA', agm: '2026-08-12', led: '2026-10-14', exd: '2026-10-15', rec: '2026-10-16', pay: '2026-10-28', amount: { text: '6.2 فلس', aed: 0.062 }, url: DOC, ledValid: true }])
  })

  it('آخر يوم شراء غير المتسق (بعد الاستبعاد أو قبله بشهر) لا يُعتمد', () => {
    const rows = parseDfmDividends(page(
      { code: 'GFH', led: '30/05/2026', exd: '31/03/2026' },
      { code: 'DU', led: '30/06/2026', exd: '31/07/2026' },
      { code: 'EII', led: '04/05/2026', exd: '04/05/2026' },
    ))
    expect(rows.map((r) => r.ledValid)).toEqual([false, false, false])
  })

  it('يتجاهل الترويسة والصفوف الناقصة', () => {
    expect(parseDfmDividends('<tr><th>Company</th></tr><tr><td data-label="Company">X</td></tr>')).toEqual([])
  })
})

describe('dmyToIso / dfmAmount / dfmCode', () => {
  it('الحالات', () => {
    expect(dmyToIso('09/04/2026')).toBe('2026-04-09')
    expect(dmyToIso('--')).toBeNull()
    expect(dfmAmount('1 AED')).toEqual({ text: '1 درهم', aed: 1 })
    expect(dfmAmount('30.000 %')).toEqual({ text: '30% من القيمة الاسمية', aed: null })
    expect(dfmAmount('--')).toBeNull()
    expect(dfmCode({ ex: 'DFM', sym: 'MASHREQ', tradingview: 'DFM-MASQ' })).toBe('MASQ')
    expect(dfmCode({ ex: 'DFM', sym: 'DEWA' })).toBe('DEWA')
    expect(dfmCode({ ex: 'ADX', sym: 'FAB' })).toBeNull()
  })
})

const row = (o) => ({ code: 'X', agm: null, led: null, rec: null, pay: null, amount: null, url: null, ledValid: false, ...o })
const autoDiv = (o = {}) => ({ ps: '6.2 فلس', yld: '~6%', lastEnt: null, exd: '2026-10-15', rec: null, pay: '2026-10-28', agm: null, freq: null, auto: { src: 'tradingview', asof: '2026-12-01', fields: ['exd', 'pay', 'ps', 'yld'] }, ...o })
const TODAY = '2026-12-11'

describe('applyOfficialDfm', () => {
  it('الحدث نفسه: يُكمل آخر يوم شراء وإغلاق السجل ويزيل «يلزم التحقق» عمّا طابق ويربط الإفصاح', () => {
    const r = row({ agm: '2026-08-12', led: '2026-10-14', exd: '2026-10-15', rec: '2026-10-16', pay: '2026-10-28', amount: { text: '6.2 فلس', aed: 0.062 }, url: DOC, ledValid: true })
    const { div, conflicts } = applyOfficialDfm(autoDiv(), [r], TODAY)
    expect(div).toMatchObject({ lastEnt: '2026-10-14', rec: '2026-10-16', agm: '2026-08-12', src: { url: DOC, asof: TODAY } })
    expect(div.auto.fields).toEqual(['yld'])
    expect(conflicts).toEqual([])
  })

  it('يصحّح التاريخ الآلي المخالف للرسمي، ويُبقي اليدوي المخالف ويرفع تعارضًا', () => {
    const r = row({ exd: '2026-10-16', pay: '2026-10-29' })
    expect(applyOfficialDfm(autoDiv(), [r], TODAY).div).toMatchObject({ exd: '2026-10-16', pay: '2026-10-29' })
    const manual = applyOfficialDfm(autoDiv({ auto: undefined }), [r], TODAY)
    expect(manual.div.exd).toBe('2026-10-15')
    expect(manual.conflicts).toEqual([{ field: 'exd', manual: '2026-10-15', official: '2026-10-16' }, { field: 'pay', manual: '2026-10-28', official: '2026-10-29' }])
    expect(manual.div.src).toBeUndefined()
  })

  it('النسبة المئوية لا تستبدل مبلغًا بالدرهم ولا تُزيل علامته', () => {
    const r = row({ exd: '2026-10-15', pay: '2026-10-28', amount: { text: '30% من القيمة الاسمية', aed: null } })
    const { div } = applyOfficialDfm(autoDiv(), [r], TODAY)
    expect(div.ps).toBe('6.2 فلس')
    expect(div.auto.fields).toContain('ps')
  })

  it('حدث رسمي أحدث يحلّ محل الأخير الآلي، وقادم يُكتب في خانة الشريحة القادمة', () => {
    const newer = row({ exd: '2026-11-13', pay: '2026-11-27', led: '2026-11-12', ledValid: true, amount: { text: '50 فلس', aed: 0.5 } })
    const upcoming = row({ exd: '2026-12-18', pay: '2027-01-05', amount: { text: '12 فلس', aed: 0.12 } })
    const { div, changes } = applyOfficialDfm(autoDiv({ exd: '2026-04-03', pay: '2026-04-22' }), [newer, upcoming], TODAY)
    expect(div).toMatchObject({ exd: '2026-11-13', pay: '2026-11-27', lastEnt: '2026-11-12', ps: '50 فلس', nextExd: '2026-12-18', nextPay: '2027-01-05', nextPs: '12 فلس', src: { url: DFM_DIVIDENDS_URL } })
    expect(div.auto.fields).toEqual(['yld'])
    expect(changes.map((c) => c.kind)).toEqual(['filled', 'new', 'upcoming'])
  })

  it('لا صفوف ← السجل كما هو', () => {
    const d = autoDiv()
    expect(applyOfficialDfm(d, [], TODAY).div).toBe(d)
  })
})

/** بنية جدول سوق أبوظبي: ترويسة بالأسماء، وخلايا بلا data-label، ومبلغ مقرّب برمز الدرهم. */
const adxPage = (rows) =>
  '<table><tr><th>Company</th><th>Meeting Date</th><th>Dividend Per Share/Unit</th><th>Last Date Participate</th><th>Ex Date</th><th>Registry Closing Date</th><th>Payment Date</th></tr>' +
  rows.map(([co, agm, led, exd, rec, pay]) => `<tr><td><a href="https://www.adx.ae/main-market/company-profile/assembly-meetings?symbols=${co}&amp;date=x" class="company-link">${co}</a></td><td>${agm}</td><td><div><span class="dirham-symbol">ê</span> 0.05</div></td><td>${led}</td><td>${exd}</td><td>${rec}</td><td>${pay}</td></tr>`).join('') +
  '</table>'

describe('parseAdxDividends', () => {
  it('يربط الأعمدة بالترويسة، ولا يعتمد المبلغ المقرّب', () => {
    const [r] = parseAdxDividends(adxPage([['ADNOCDIST', '06/11/2026', '12/11/2026', '13/11/2026', '16/11/2026', '01/12/2026']]))
    expect(r).toEqual({ code: 'ADNOCDIST', agm: '2026-11-06', led: '2026-11-12', exd: '2026-11-13', rec: '2026-11-16', pay: '2026-12-01', amount: null, url: 'https://www.adx.ae/main-market/company-profile/assembly-meetings?symbols=ADNOCDIST&date=x', ledValid: true })
  })

  it('صفحة بلا جدول التوزيعات ← لا صفوف', () => {
    expect(parseAdxDividends('<table><tr><th>Other</th></tr></table>')).toEqual([])
  })

  it('رمز أبوظبي، والدمج يُبقي مبلغ المنصة ويربط مصدر سوق أبوظبي', () => {
    expect(adxCode({ ex: 'ADX', sym: 'FAB' })).toBe('FAB')
    expect(adxCode({ ex: 'DFM', sym: 'DEWA' })).toBeNull()
    const [r] = parseAdxDividends(adxPage([['ADNOCDIST', '06/11/2026', '12/11/2026', '13/11/2026', '16/11/2026', '01/12/2026']]))
    const { div } = applyOfficial(autoDiv({ exd: '2026-11-13', pay: '2026-12-01', ps: '5.1425 فلس' }), [r], TODAY, SOURCES.adx)
    expect(div).toMatchObject({ ps: '5.1425 فلس', lastEnt: '2026-11-12', rec: '2026-11-16', src: { label: SOURCES.adx.rowLabel } })
    expect(div.auto.fields).toEqual(['ps', 'yld'])
  })
})
