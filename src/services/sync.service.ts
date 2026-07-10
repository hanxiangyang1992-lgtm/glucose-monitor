import { supabase } from '@/lib/supabase'
import { db } from '@/db'
import type { MealRecord, GlucoseRecord, FamilyMember, Family } from '@/types'

/** 检查 Supabase 是否已配置 */
export function isSyncAvailable(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL
  return !!url && !url.includes('your_supabase')
}

export const syncService = {
  /** ====== 家庭 & 成员同步 ====== */

  /** 上传家庭成员到云端 */
  async uploadMember(member: FamilyMember): Promise<void> {
    if (!isSyncAvailable()) return
    await supabase.from('members').upsert({
      id: member.id,
      family_id: member.family_id,
      name: member.name,
      role: member.role,
      email: member.email,
      avatar_url: member.avatar_url,
      health_conditions: member.health_conditions || [],
      created_at: member.created_at,
    })
  },

  /** 上传家庭到云端 */
  async uploadFamily(family: Family): Promise<void> {
    if (!isSyncAvailable()) return
    await supabase.from('families').upsert({
      id: family.id,
      name: family.name,
      invite_code: family.invite_code,
      created_at: family.created_at,
    })
  },

  /** 从云端拉取家庭成员 */
  async downloadFamilyMembers(familyId: string): Promise<FamilyMember[]> {
    if (!isSyncAvailable()) return []
    const { data } = await supabase
      .from('members')
      .select('*')
      .eq('family_id', familyId)
    return (data || []) as FamilyMember[]
  },

  /** 从云端拉取家庭（通过邀请码） */
  async findFamilyByInviteCode(code: string): Promise<Family | null> {
    if (!isSyncAvailable()) return null
    const { data } = await supabase
      .from('families')
      .select('*')
      .eq('invite_code', code)
      .single()
    return data as Family | null
  },

  /** ====== 饮食记录同步 ====== */

  /** 上传饮食记录 */
  async uploadMeal(meal: MealRecord): Promise<void> {
    if (!isSyncAvailable()) return
    // 上传 meal
    await supabase.from('meals').upsert({
      id: meal.id,
      member_id: meal.member_id,
      meal_type: meal.meal_type,
      meal_time: meal.meal_time,
      photo_url: meal.photo_url,
      photo_thumbnail: meal.photo_thumbnail,
      total_calories: meal.total_calories,
      total_carbs: meal.total_carbs,
      total_protein: meal.total_protein,
      total_fat: meal.total_fat,
      health_score: meal.health_score,
      advice: meal.advice,
      synced: true,
      created_at: meal.created_at,
      updated_at: meal.updated_at,
    })
    // 上传 food_items
    if (meal.food_items?.length) {
      // 先删旧数据再插新
      await supabase.from('food_items').delete().eq('meal_id', meal.id)
      await supabase.from('food_items').insert(
        meal.food_items.map(item => ({
          id: item.id,
          meal_id: item.meal_id,
          name: item.name,
          food_id: item.food_id,
          portion: item.portion,
          calories: item.calories,
          carbs: item.carbs,
          protein: item.protein,
          fat: item.fat,
          fiber: item.fiber,
          gi_value: item.gi_value,
          source: item.source,
          created_at: new Date().toISOString(),
        }))
      )
    }
    // 标记本地已同步
    await db.meals.update(meal.id, { synced: true })
  },

  /** 拉取指定成员的全部饮食记录 */
  async downloadMeals(memberId: string): Promise<MealRecord[]> {
    if (!isSyncAvailable()) return []
    const { data: meals } = await supabase
      .from('meals')
      .select('*')
      .eq('member_id', memberId)
      .order('meal_time', { ascending: false })
      .limit(100)

    if (!meals?.length) return []

    // 批量获取 food_items
    const mealIds = meals.map(m => m.id)
    const { data: items } = await supabase
      .from('food_items')
      .select('*')
      .in('meal_id', mealIds)

    return meals.map(meal => ({
      ...meal,
      food_items: (items || []).filter(i => i.meal_id === meal.id),
    })) as MealRecord[]
  },

  /** ====== 血糖记录同步 ====== */

  /** 上传血糖记录 */
  async uploadGlucose(record: GlucoseRecord): Promise<void> {
    if (!isSyncAvailable()) return
    await supabase.from('glucose_records').upsert({
      id: record.id,
      member_id: record.member_id,
      value: record.value,
      period: record.period,
      meal_type: record.meal_type || null,
      note: record.note || null,
      is_abnormal: record.is_abnormal,
      recorded_at: record.recorded_at,
      synced: true,
      created_at: record.created_at,
    })
    await db.glucose.update(record.id, { synced: true })
  },

  /** 拉取指定成员的血糖记录 */
  async downloadGlucose(memberId: string, days = 30): Promise<GlucoseRecord[]> {
    if (!isSyncAvailable()) return []
    const since = new Date()
    since.setDate(since.getDate() - days)
    const { data } = await supabase
      .from('glucose_records')
      .select('*')
      .eq('member_id', memberId)
      .gte('recorded_at', since.toISOString())
      .order('recorded_at', { ascending: false })
    return (data || []) as GlucoseRecord[]
  },

  /** ====== 全量同步 ====== */

  /** 上传所有本地未同步数据 */
  async pushAll(memberId: string): Promise<void> {
    if (!isSyncAvailable()) return

    // 上传成员和家庭信息
    const member = await db.members.get(memberId)
    if (member) {
      await syncService.uploadMember(member)
      const family = await db.families.get(member.family_id)
      if (family) await syncService.uploadFamily(family)
    }

    // 上传未同步的饮食
    const unsyncedMeals = await db.meals
      .where('member_id').equals(memberId)
      .filter(m => !m.synced)
      .toArray()
    for (const meal of unsyncedMeals) {
      meal.food_items = await db.foodItems.where('meal_id').equals(meal.id).toArray()
      await syncService.uploadMeal(meal)
    }

    // 上传未同步的血糖
    const unsyncedGlucose = await db.glucose
      .where('member_id').equals(memberId)
      .filter(r => !r.synced)
      .toArray()
    for (const record of unsyncedGlucose) {
      await syncService.uploadGlucose(record as any)
    }
  },

  /** 从云端拉取指定成员的全部数据到本地 */
  async pullAll(memberId: string): Promise<void> {
    if (!isSyncAvailable()) return

    // 拉取饮食
    const remoteMeals = await syncService.downloadMeals(memberId)
    for (const meal of remoteMeals) {
      const exists = await db.meals.get(meal.id)
      if (!exists) {
        const foodItems = meal.food_items || []
        delete (meal as any).food_items
        meal.synced = true
        await db.meals.put(meal)
        if (foodItems.length) {
          await db.foodItems.bulkPut(foodItems)
        }
      }
    }

    // 拉取血糖
    const remoteGlucose = await syncService.downloadGlucose(memberId)
    for (const record of remoteGlucose) {
      const exists = await db.glucose.get(record.id)
      if (!exists) {
        record.synced = true
        await db.glucose.put(record as any)
      }
    }
  },

  /** 拉取家庭成员及其数据 */
  async pullFamilyData(familyId: string, excludeMemberId?: string): Promise<void> {
    if (!isSyncAvailable()) return

    // 拉取成员
    const remoteMembers = await syncService.downloadFamilyMembers(familyId)
    for (const member of remoteMembers) {
      const exists = await db.members.get(member.id)
      if (!exists) {
        await db.members.put(member)
      } else {
        await db.members.update(member.id, member)
      }
    }

    // 拉取每个成员的数据
    for (const member of remoteMembers) {
      if (member.id === excludeMemberId) continue // 跳过自己
      await syncService.pullAll(member.id)
    }
  },
}
