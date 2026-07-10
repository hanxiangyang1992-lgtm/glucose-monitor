export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodSource = 'ai' | 'manual' | 'database'

export interface NutritionInfo {
  calories: number    // kcal/100g
  carbs: number       // 碳水 g/100g
  protein: number     // 蛋白质 g/100g
  fat: number         // 脂肪 g/100g
  fiber?: number      // 膳食纤维 g/100g
  gi_value?: number   // 血糖生成指数
}

export interface FoodItem {
  id: string
  meal_id: string
  name: string
  food_id?: string       // 关联后端食物数据库 ID
  portion: number        // 份量(g)
  calories: number       // 热量 kcal/100g
  carbs: number
  protein: number
  fat: number
  fiber?: number
  gi_value?: number
  source: FoodSource
  confidence?: number    // AI 识别置信度 0-1
}

export interface MealRecord {
  id: string
  member_id: string
  meal_type: MealType
  meal_time: string       // ISO timestamp
  photo_url?: string
  photo_thumbnail?: string // base64 缩略图
  total_calories: number
  total_carbs: number
  total_protein: number
  total_fat: number
  health_score?: number   // 0-100
  advice?: string
  food_items: FoodItem[]
  synced: boolean
  created_at: string
  updated_at: string
}
