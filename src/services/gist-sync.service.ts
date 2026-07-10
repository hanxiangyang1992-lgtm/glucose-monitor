import { db } from '@/db'
import type { MealRecord, GlucoseRecord, FamilyMember, Family, FoodItem } from '@/types'

const GIST_TOKEN_KEY = 'github_gist_token'
const GIST_ID_KEY = 'github_gist_id'

interface GistFile {
  filename: string
  content: string
}

interface SyncPayload {
  version: 2
  updated_at: string
  updated_by: string
  family: Family | null
  members: FamilyMember[]
  meals: Array<MealRecord & { food_items: FoodItem[] }>
  glucose: GlucoseRecord[]
}

/** 检查是否已配置 GitHub Gist 同步 */
export function isGistSyncConfigured(): boolean {
  return !!(getGistToken() && getGistId())
}

export function getGistToken(): string | null {
  return localStorage.getItem(GIST_TOKEN_KEY)
}

export function getGistId(): string | null {
  return localStorage.getItem(GIST_ID_KEY)
}

export function saveGistToken(token: string): void {
  localStorage.setItem(GIST_TOKEN_KEY, token)
}

export function saveGistId(id: string): void {
  localStorage.setItem(GIST_ID_KEY, id)
}

export function clearGistSync(): void {
  localStorage.removeItem(GIST_TOKEN_KEY)
  localStorage.removeItem(GIST_ID_KEY)
}

export const githubSyncService = {
  /** 创建 Gist 并上传所有数据 */
  async createGist(token: string, memberId: string): Promise<string> {
    const payload = await buildPayload(memberId)
    const files: Record<string, GistFile> = {
      'glucose-diet-data.json': {
        filename: 'glucose-diet-data.json',
        content: JSON.stringify(payload, null, 2),
      },
    }

    const resp = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        description: '血糖饮食监测 - 家庭数据同步',
        public: false,
        files,
      }),
    })

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}))
      throw new Error(err.message || `创建失败 (HTTP ${resp.status})`)
    }

    const data = await resp.json()
    const gistId = data.id as string

    saveGistToken(token)
    saveGistId(gistId)
    return gistId
  },

  /** 上传数据到已有 Gist */
  async pushData(memberId: string): Promise<void> {
    const token = getGistToken()
    const gistId = getGistId()
    if (!token || !gistId) return

    try {
      const payload = await buildPayload(memberId)
      const files: Record<string, GistFile> = {
        'glucose-diet-data.json': {
          filename: 'glucose-diet-data.json',
          content: JSON.stringify(payload, null, 2),
        },
      }

      await fetch(`https://api.github.com/gists/${gistId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ files }),
      })
    } catch (err) {
      console.warn('[gist-sync] 上传失败:', err)
    }
  },

  /** 从 Gist 拉取数据（不需要 token） */
  async pullData(gistId: string): Promise<SyncPayload | null> {
    try {
      const resp = await fetch(`https://api.github.com/gists/${gistId}`, {
        headers: {
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })

      if (!resp.ok) return null

      const data = await resp.json()
      const file = data.files?.['glucose-diet-data.json']
      if (!file?.content) return null

      const payload = JSON.parse(file.content) as SyncPayload
      if (payload.version !== 2) return null
      return payload
    } catch {
      return null
    }
  },

  /** 验证 token 是否有效 */
  async validateToken(token: string): Promise<boolean> {
    try {
      const resp = await fetch('https://api.github.com/user', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })
      return resp.ok
    } catch {
      return false
    }
  },

  /** 导入 Gist 数据到本地 */
  async importFromGist(gistId: string): Promise<{ members: number; meals: number; glucose: number }> {
    const payload = await this.pullData(gistId)
    if (!payload) throw new Error('无法读取同步数据，请检查同步码')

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

    // 导入饮食
    for (const meal of payload.meals) {
      const exists = await db.meals.get(meal.id)
      if (!exists) {
        const foodItems = meal.food_items || []
        const { food_items: _, ...mealData } = meal as any
        await db.meals.put({ ...mealData, synced: true })
        if (foodItems.length) {
          await db.foodItems.bulkPut(foodItems)
        }
        mealsCount++
      }
    }

    // 导入血糖
    for (const record of payload.glucose) {
      const exists = await db.glucose.get(record.id)
      if (!exists) {
        await db.glucose.put({ ...record, synced: true })
        glucoseCount++
      }
    }

    saveGistId(gistId)
    return { members: membersCount, meals: mealsCount, glucose: glucoseCount }
  },
}

/** 构建同步数据载荷 */
async function buildPayload(memberId: string): Promise<SyncPayload> {
  const member = await db.members.get(memberId)
  const family = member ? await db.families.get(member.family_id) : null
  const members = family ? await db.members.where('family_id').equals(family.id).toArray() : []

  const allMeals: Array<MealRecord & { food_items: FoodItem[] }> = []
  for (const m of members) {
    const meals = await db.meals.where('member_id').equals(m.id).toArray()
    for (const meal of meals) {
      const foodItems = await db.foodItems.where('meal_id').equals(meal.id).toArray()
      allMeals.push({ ...meal, food_items: foodItems })
    }
  }

  const allGlucose: GlucoseRecord[] = []
  for (const m of members) {
    const records = await db.glucose.where('member_id').equals(m.id).toArray()
    allGlucose.push(...records)
  }

  return {
    version: 2,
    updated_at: new Date().toISOString(),
    updated_by: member?.name || '未知',
    family: family || null,
    members,
    meals: allMeals,
    glucose: allGlucose,
  }
}
