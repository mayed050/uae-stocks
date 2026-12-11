import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPref, writePref } from '@/storage'

describe('readPref / writePref', () => {
  afterEach(() => vi.restoreAllMocks())

  it('يقرأ ويكتب حين يتاح التخزين', () => {
    writePref('k', 'v')
    expect(readPref('k')).toBe('v')
  })

  it('لا يرمي حين يحظر المتصفح التخزين (التصفح الخاص)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
    expect(readPref('k')).toBeNull()
    expect(() => writePref('k', 'v')).not.toThrow()
  })
})
