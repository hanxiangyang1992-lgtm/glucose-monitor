import Dexie, { type Table } from 'dexie'
import type { Family, FamilyMember, MealRecord, FoodItem, GlucoseRecord, SyncEntry, ApiQuota } from '@/types'

/** 本地食物营养数据库条目 */
export interface FoodDatabaseEntry {
  id?: number
  food_id?: string   // 关联后端食物数据库 ID
  name: string
  category: string  // 主食、蔬菜、肉类、水果、饮品、零食等
  calories: number
  carbs: number
  protein: number
  fat: number
  fiber?: number
  gi_value?: number
  portion_hint?: string  // 份量提示如"一碗(200g)"
}

/** 数据库元信息键值对（如食物数据库版本号） */
export interface DbMetaEntry {
  key: string
  value: string
  updated_at: string
}

export class LocalDB extends Dexie {
  families!: Table<Family, string>
  members!: Table<FamilyMember, string>
  meals!: Table<MealRecord, string>
  foodItems!: Table<FoodItem, string>
  glucose!: Table<GlucoseRecord, string>
  syncQueue!: Table<SyncEntry, number>
  apiQuota!: Table<ApiQuota, string>
  foodDatabase!: Table<FoodDatabaseEntry, number>
  dbMeta!: Table<DbMetaEntry, string>

  constructor() {
    super('GlucoseDietDB')
    this.version(1).stores({
      families: 'id, name, created_at',
      members: 'id, family_id, role, [family_id+role]',
      meals: 'id, member_id, meal_time, meal_type, synced, [member_id+meal_time], [member_id+meal_type]',
      foodItems: 'id, meal_id',
      glucose: 'id, member_id, recorded_at, period, synced, [member_id+recorded_at], [member_id+period]',
      syncQueue: '++id, table_name, record_id, action, created_at',
      apiQuota: 'api_name',
      foodDatabase: '++id, name, category, [category]',
      dbMeta: 'key',
    })
  }
}

/** 获取食物数据库缓存版本号 */
export async function getFoodDatabaseVersion(): Promise<string | null> {
  const entry = await db.dbMeta.get('foodDatabaseVersion')
  return entry?.value ?? null
}

/** 设置食物数据库缓存版本号 */
export async function setFoodDatabaseVersion(version: string): Promise<void> {
  await db.dbMeta.put({
    key: 'foodDatabaseVersion',
    value: version,
    updated_at: new Date().toISOString(),
  })
}

export const db = new LocalDB()
