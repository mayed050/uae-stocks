/**
 * وصول آمن إلى localStorage: في التصفح الخاص لبعض المتصفحات، أو حين يحظر المستخدم التخزين،
 * يرمي المتصفح استثناءً عند القراءة أو الكتابة — فتتعطّل الصفحة كاملة عند التحميل. هنا يُعامل
 * التخزين تفضيلًا اختياريًا: عند تعذّره تُرجَع null ويُتجاهل الحفظ بصمت.
 */
export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // التخزين غير متاح: يبقى الاختيار لهذه الجلسة فقط
  }
}
