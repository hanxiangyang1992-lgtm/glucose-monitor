import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { MealRecord, FoodItem, MealType } from '@/types'
import type { FoodDatabaseEntry } from '@/db'
import { mealService } from '@/services/meal.service'

export const useMealStore = defineStore('meal', () => {
  const records = ref<MealRecord[]>([])
  const todayRecords = ref<MealRecord[]>([])
  const isLoading = ref(false)
  const foodSearchResults = ref<FoodDatabaseEntry[]>([])
  const foodCategories = ref<string[]>([])

  /** 加载饮食记录列表 */
  async function loadRecords(memberId: string, options?: {
    startDate?: string
    endDate?: string
    mealType?: MealType
    limit?: number
  }) {
    isLoading.value = true
    try {
      records.value = await mealService.getRecords(memberId, options)
    } finally {
      isLoading.value = false
    }
  }

  /** 加载今日饮食 */
  async function loadTodayRecords(memberId: string) {
    isLoading.value = true
    try {
      todayRecords.value = await mealService.getTodayRecords(memberId)
    } finally {
      isLoading.value = false
    }
  }

  /** 添加饮食记录 */
  async function addMeal(data: {
    member_id: string
    meal_type: MealType
    meal_time: string
    photo_url?: string
    photo_thumbnail?: string
    food_items: Omit<FoodItem, 'id' | 'meal_id'>[]
  }): Promise<MealRecord> {
    const meal = await mealService.addMeal(data)
    // 刷新今日记录
    await loadTodayRecords(data.member_id)
    return meal
  }

  /** 删除饮食记录 */
  async function deleteMeal(id: string, memberId: string) {
    await mealService.deleteMeal(id)
    records.value = records.value.filter((r) => r.id !== id)
    todayRecords.value = todayRecords.value.filter((r) => r.id !== id)
  }

  /** 搜索食物数据库 */
  async function searchFoodDatabase(keyword: string) {
    foodSearchResults.value = await mealService.searchFoodDatabase(keyword)
  }

  /** 加载食物分类 */
  async function loadFoodCategories() {
    foodCategories.value = await mealService.getFoodCategories()
  }

  /** 按分类获取食物 */
  async function getFoodsByCategory(category: string): Promise<FoodDatabaseEntry[]> {
    return mealService.getFoodsByCategory(category)
  }

  return {
    records,
    todayRecords,
    isLoading,
    foodSearchResults,
    foodCategories,
    loadRecords,
    loadTodayRecords,
    addMeal,
    deleteMeal,
    searchFoodDatabase,
    loadFoodCategories,
    getFoodsByCategory,
  }
})
