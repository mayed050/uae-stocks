import { describe, it, expect } from 'vitest'
import { eventsFromDiv, eventsFromDfmRows, mergeEvents, updateArchive } from '../history.mjs'

const site = (o = {}) => ({ exd: '2026-10-15', led: null, rec: null, pay: '2026-10-29', agm: null, ps: '6.2 فلس', aed: 0.062, src: 'site', url: null, verified: false, ...o })
const dfm = (o = {}) => ({ ...site(), led: '2026-10-14', rec: '2026-10-16', pay: '2026-10-28', src: 'dfm', url: 'https://feeds.dfm.ae/x.pdf', verified: true, ...o })

describe('eventsFromDiv', () => {
  it('الأخير والقادم، والنسبة المئوية بلا مبلغ بالدرهم، والآلي غير مؤكَّد', () => {
    const ev = eventsFromDiv({ ps: '30% من القيمة الاسمية', exd: '2026-04-03', pay: '2026-04-22', lastEnt: null, rec: null, agm: null, nextExd: '2026-12-18', nextPs: '12 فلس', auto: { fields: ['nextExd'] } })
    expect(ev).toHaveLength(2)
    expect(ev[0]).toMatchObject({ exd: '2026-04-03', aed: null, verified: true })
    expect(ev[1]).toMatchObject({ exd: '2026-12-18', aed: 0.12, verified: false })
  })
})

describe('eventsFromDfmRows', () => {
  it('لا يعتمد آخر يوم شراء غير المتسق', () => {
    const [e] = eventsFromDfmRows([{ exd: '2026-07-31', led: '2026-06-30', ledValid: false, rec: '2026-08-03', pay: '2026-08-21', agm: null, amount: { text: '26 فلس', aed: 0.26 }, url: null }])
    expect(e).toMatchObject({ led: null, rec: '2026-08-03', aed: 0.26, src: 'dfm', verified: true })
  })
})

describe('mergeEvents', () => {
  it('الحدث نفسه من المصدرين: الرسمي يعلو ويُبقي ما ليس عنده، بلا تكرار', () => {
    const { list, added, updated } = mergeEvents([site({ agm: '2026-08-12' })], [dfm()])
    expect(added).toBe(0)
    expect(updated).toBe(1)
    expect(list).toEqual([dfm({ agm: '2026-08-12' })])
  })

  it('لا يُستبدل الرسمي بقيم المنصة، ويُكمَّل ناقصه فقط', () => {
    const { list } = mergeEvents([dfm({ agm: null })], [site({ pay: '2026-11-30', agm: '2026-08-12' })])
    expect(list[0]).toMatchObject({ pay: '2026-10-28', agm: '2026-08-12', src: 'dfm' })
  })

  it('حدث جديد يُضاف، ولا يُحذف القديم، والترتيب من الأحدث', () => {
    const { list, added } = mergeEvents([dfm({ exd: '2026-04-10' })], [site()])
    expect(added).toBe(1)
    expect(list.map((e) => e.exd)).toEqual(['2026-10-15', '2026-04-10'])
  })

  it('تكرار الدمج بالمدخلات نفسها لا يغيّر شيئًا', () => {
    const once = mergeEvents([], [dfm(), site()]).list
    const twice = mergeEvents(once, [dfm(), site()])
    expect(twice).toMatchObject({ added: 0, updated: 0 })
    expect(twice.list).toEqual(once)
  })
})

describe('updateArchive', () => {
  it('يجمع صفوف سوق دبي وأحداث المنصة لكل سهم، ويُبقي أسهمًا لم تعد في البيانات', () => {
    const stocks = [{ sym: 'DEWA', div: { exd: '2026-10-15', pay: '2026-10-29', ps: '6.2 فلس' } }]
    const prev = { updated: '2026-01-01T00:00:00.000Z', events: { OLD: [site({ exd: '2025-04-01' })] } }
    const rows = { DEWA: [{ exd: '2026-04-10', led: '2026-04-09', ledValid: true, rec: '2026-04-13', pay: '2026-04-20', agm: null, amount: { text: '6.2 فلس', aed: 0.062 }, url: null }] }
    const { store, added } = updateArchive(prev, stocks, rows, '2026-12-12T00:00:00.000Z')
    expect(Object.keys(store.events)).toEqual(['DEWA', 'OLD'])
    expect(store.events.DEWA.map((e) => e.exd)).toEqual(['2026-10-15', '2026-04-10'])
    expect(added).toBe(2)
  })
})
