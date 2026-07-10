import { db } from '@/db'
import type { FoodDatabaseEntry } from '@/db'
import { generateId, calculateTotalNutrition } from '@/utils/nutrition'
import { getToday } from '@/utils/date'
import type { MealRecord, FoodItem, MealType } from '@/types'

export const mealService = {
  /**
   * 添加饮食记录（含食物条目）
   */
  async addMeal(data: {
    member_id: string
    meal_type: MealType
    meal_time: string
    photo_url?: string
    photo_thumbnail?: string
    food_items: Omit<FoodItem, 'id' | 'meal_id'>[]
  }): Promise<MealRecord> {
    const mealId = generateId()
    const now = new Date().toISOString()

    // 为每个 food_item 生成 id 并设置 meal_id
    const foodItems: FoodItem[] = data.food_items.map((item) => ({
      ...item,
      id: generateId(),
      meal_id: mealId,
    }))

    // 计算总营养
    const nutrition = calculateTotalNutrition(foodItems)

    const meal: MealRecord = {
      id: mealId,
      member_id: data.member_id,
      meal_type: data.meal_type,
      meal_time: data.meal_time,
      photo_url: data.photo_url,
      photo_thumbnail: data.photo_thumbnail,
      total_calories: nutrition.total_calories,
      total_carbs: nutrition.total_carbs,
      total_protein: nutrition.total_protein,
      total_fat: nutrition.total_fat,
      food_items: foodItems,
      synced: false,
      created_at: now,
      updated_at: now,
    }

    // 存入 Dexie
    await db.meals.add(meal)
    await db.foodItems.bulkAdd(foodItems)

    // 自动同步到云端
    const { syncService, isSyncAvailable } = await import('@/services/sync.service')
    if (isSyncAvailable()) {
      syncService.uploadMeal(meal).catch(() => {})
    }
    // GitHub Gist 同步
    const { isGistSyncConfigured, githubSyncService } = await import('@/services/gist-sync.service')
    if (isGistSyncConfigured()) {
      githubSyncService.pushData(data.member_id).catch(() => {})
    }
    // URL 哈希自动更新（分享链接）
    const { updateUrlHash } = await import('@/services/url-share.service')
    updateUrlHash(data.member_id).catch(() => {})

    return meal
  },

  /**
   * 获取饮食记录列表（含 food_items）
   */
  async getRecords(
    memberId: string,
    options?: { startDate?: string; endDate?: string; mealType?: MealType; limit?: number }
  ): Promise<MealRecord[]> {
    let query = db.meals.where('member_id').equals(memberId)

    if (options?.startDate) {
      query = db.meals.where('[member_id+meal_time]').between(
        [memberId, options.startDate],
        [memberId, options.endDate ?? '9999-12-31'],
        true,
        true
      ) as any
    }

    let records = await query.reverse().sortBy('meal_time')

    if (options?.mealType) {
      records = records.filter((r) => r.meal_type === options.mealType)
    }

    if (options?.limit) {
      records = records.slice(0, options.limit)
    }

    // 加载关联的 foodItems
    for (const record of records) {
      record.food_items = await db.foodItems.where('meal_id').equals(record.id).toArray()
    }

    return records
  },

  /**
   * 获取今日饮食
   */
  async getTodayRecords(memberId: string): Promise<MealRecord[]> {
    const today = getToday()
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowStr = tomorrow.toISOString().slice(0, 10)

    return mealService.getRecords(memberId, {
      startDate: today,
      endDate: tomorrowStr,
    })
  },

  /**
   * 删除记录（含关联 foodItems）
   */
  async deleteMeal(id: string): Promise<void> {
    await db.foodItems.where('meal_id').equals(id).delete()
    await db.meals.delete(id)
  },

  /**
   * 搜索食物数据库（模糊匹配）
   */
  async searchFoodDatabase(keyword: string): Promise<FoodDatabaseEntry[]> {
    if (!keyword.trim()) return []

    const allFoods = await db.foodDatabase.toArray()
    const kw = keyword.trim().toLowerCase()
    return allFoods.filter((f) => f.name.toLowerCase().includes(kw))
  },

  /**
   * 获取食物分类列表
   */
  async getFoodCategories(): Promise<string[]> {
    const allFoods = await db.foodDatabase.toArray()
    const cats = new Set(allFoods.map((f) => f.category))
    return Array.from(cats)
  },

  /**
   * 按分类获取食物
   */
  async getFoodsByCategory(category: string): Promise<FoodDatabaseEntry[]> {
    return db.foodDatabase.where('category').equals(category).toArray()
  },
}
