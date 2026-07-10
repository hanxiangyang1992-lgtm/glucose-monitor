/**
 * 日期相关工具函数
 */

/** 格式化为 YYYY-MM-DD */
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 格式化为 HH:mm */
export function formatTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${min}`
}

/** 格式化为 YYYY-MM-DD HH:mm */
export function formatDateTime(date: string | Date): string {
  return `${formatDate(date)} ${formatTime(date)}`
}

/** 返回今天的 ISO 日期字符串 YYYY-MM-DD */
export function getToday(): string {
  return formatDate(new Date())
}

/** 根据当前时间推断餐次 */
export function getMealTypeByTime(date?: Date): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  const d = date ?? new Date()
  const hour = d.getHours()
  if (hour >= 5 && hour < 10) return 'breakfast'
  if (hour >= 10 && hour < 14) return 'lunch'
  if (hour >= 14 && hour < 17) return 'snack'
  return 'dinner'
}

/** 获取本周（周一到周日）的日期范围 */
export function getWeekRange(date?: Date): { start: string; end: string } {
  const d = date ?? new Date()
  const day = d.getDay() // 0=周日, 1=周一 ... 6=周六
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(d)
  monday.setDate(d.getDate() + diffToMonday)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return {
    start: formatDate(monday),
    end: formatDate(sunday),
  }
}

/** 相对时间描述，如 "3分钟前", "2小时前", "昨天" 等 */
export function getRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const now = Date.now()
  const diff = now - d.getTime()

  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return '刚刚'

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}分钟前`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`

  const days = Math.floor(hours / 24)
  if (days === 1) return '昨天'
  if (days === 2) return '前天'
  if (days < 7) return `${days}天前`

  const weeks = Math.floor(days / 7)
  if (weeks < 4) return `${weeks}周前`

  const months = Math.floor(days / 30)
  if (months < 12) return `${months}个月前`

  const years = Math.floor(days / 365)
  return `${years}年前`
}
