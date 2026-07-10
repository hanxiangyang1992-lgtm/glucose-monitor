import { db } from '@/db'
import type { MealRecord, GlucoseRecord, FamilyMember, Family, FoodItem } from '@/types'

/** URL 查询参数共享 — 核心思路来自旧版 qoter 项目：数据编码到 URL，分享即同步
 *  使用查询参数 `?d=` 避免与 Vue Router hash 模式冲突 */

const QUERY_KEY = 'd'

interface SharePayload {
  v: number           // 版本号
  t: string           // 导出时间
  by: string          // 导出人
  family: Family | null
  members: FamilyMember[]
  meals: MealRecord[]
  glucose: GlucoseRecord[]
}

const CURRENT_VERSION = 3

/** 将数据编码为 URL-safe 字符串（同旧项目方案） */
function encodePayload(payload: SharePayload): string {
  try {
    const json = JSON.stringify(payload)
    // 处理 Unicode → base64（同旧项目 btoa + unescape + encodeURIComponent）
    const base64 = btoa(unescape(encodeURIComponent(json)))
    // 替换 URL 不友好字符
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  } catch {
    return ''
  }
}

/** 从 URL-safe 字符串解码 */
function decodePayload(hash: string): SharePayload | null {
  try {
    // 还原标准 base64
    let base64 = hash.replace(/-/g, '+').replace(/_/g, '/')
    // 补充 padding
    while (base64.length % 4) base64 += '='
    const json = decodeURIComponent(escape(atob(base64)))
    const payload = JSON.parse(json) as SharePayload
    if (payload.v !== CURRENT_VERSION) return null
    if (!Array.isArray(payload.members) || !Array.isArray(payload.meals) || !Array.isArray(payload.glucose)) return null
    return payload
  } catch {
    return null
  }
}

/** 判断当前 URL 是否包含可导入的共享数据 */
export function hasUrlShareData(): boolean {
  const params = new URLSearchParams(location.search)
  const data = params.get(QUERY_KEY)
  if (!data || data.length < 10) return false
  return decodePayload(data) !== null
}

/** 解析当前 URL 中的共享数据摘要 */
export function getUrlShareSummary(): { by: string; time: string; members: number; meals: number; glucose: number } | null {
  const params = new URLSearchParams(location.search)
  const data = params.get(QUERY_KEY)
  if (!data || data.length < 10) return null
  const payload = decodePayload(data)
  if (!payload) return null
  return {
    by: payload.by,
    time: payload.t,
    members: payload.members.length,
    meals: payload.meals.length,
    glucose: payload.glucose.length,
  }
}

/** 从 URL query 参数导入数据到本地数据库 */
export async function importFromUrlHash(): Promise<{ members: number; meals: number; glucose: number }> {
  const params = new URLSearchParams(location.search)
  const data = params.get(QUERY_KEY)
  if (!data || data.length < 10) {
    throw new Error('链接中没有数据')
  }
  const payload = decodePayload(data)
  if (!payload) {
    throw new Error('链接中的数据无效或版本不匹配')
  }

  let membersCount = 0
  let mealsCount = 0
  let glucoseCount = 0

  // 导入家庭
  if (payload.family) {
    const exists = await db.families.get(payload.family.id)
    if (!exists) await db.families.put(payload.family)
  }

  // 导入成员
  for (const member of payload.members) {
    const exists = await db.members.get(member.id)
    if (!exists) {
      await db.members.put(member)
      membersCount++
    }
  }

  // 导入饮食记录
  for (const meal of payload.meals) {
    const exists = await db.meals.get(meal.id)
    if (!exists) {
      const foodItems = (meal as any).food_items || []
      const { food_items: _, ...mealData } = meal as any
      await db.meals.put({ ...mealData, synced: true })
      if (foodItems.length) {
        await db.foodItems.bulkPut(foodItems)
      }
      mealsCount++
    }
  }

  // 导入血糖记录
  for (const record of payload.glucose) {
    const exists = await db.glucose.get(record.id)
    if (!exists) {
      await db.glucose.put({ ...record, synced: true })
      glucoseCount++
    }
  }

  return { members: membersCount, meals: mealsCount, glucose: glucoseCount }
}

/** 清除 URL 中的共享数据参数 */
export function clearUrlHash(): void {
  const url = new URL(location.href)
  url.searchParams.delete(QUERY_KEY)
  history.replaceState(null, '', url.toString())
}

/** 构建分享载荷并写入 URL query 参数 */
export async function updateUrlHash(memberId: string): Promise<string> {
  const member = await db.members.get(memberId)
  const family = member ? await db.families.get(member.family_id) : null
  const members = family ? await db.members.where('family_id').equals(family.id).toArray() : []

  const allMeals: MealRecord[] = []
  for (const m of members) {
    const meals = await db.meals.where('member_id').equals(m.id).toArray()
    for (const meal of meals) {
      const foodItems = await db.foodItems.where('meal_id').equals(meal.id).toArray()
      allMeals.push({ ...meal, food_items: foodItems } as any)
    }
  }

  const allGlucose: GlucoseRecord[] = []
  for (const m of members) {
    const records = await db.glucose.where('member_id').equals(m.id).toArray()
    allGlucose.push(...records)
  }

  const payload: SharePayload = {
    v: CURRENT_VERSION,
    t: new Date().toISOString(),
    by: member?.name || '未知',
    family: family || null,
    members,
    meals: allMeals,
    glucose: allGlucose,
  }

  const encoded = encodePayload(payload)
  if (!encoded) return ''

  // 更新 URL query 参数（保留 hash 路由）
  const url = new URL(location.href)
  url.searchParams.set(QUERY_KEY, encoded)
  history.replaceState(null, '', url.toString())
  return encoded
}

/** 获取当前分享链接 */
export function getShareUrl(): string {
  return location.href
}

/** 复制分享链接到剪贴板 */
export async function copyShareLink(memberId: string): Promise<string> {
  await updateUrlHash(memberId)
  const url = getShareUrl()
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    // 降级方案
    const textarea = document.createElement('textarea')
    textarea.value = url
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }
  return url
}
