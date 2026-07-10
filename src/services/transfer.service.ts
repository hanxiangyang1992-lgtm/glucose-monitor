import { db } from '@/db'
import type { MealRecord, GlucoseRecord, FamilyMember, Family } from '@/types'

export interface ExportData {
  version: 1
  exported_at: string
  exported_by: string
  family: Family | null
  members: FamilyMember[]
  meals: MealRecord[]
  glucose: GlucoseRecord[]
}

export const transferService = {
  /** 导出全部数据（指定成员的所有记录 + 家庭信息） */
  async exportAll(memberId: string): Promise<Blob> {
    const member = await db.members.get(memberId)
    const family = member ? await db.families.get(member.family_id) : null
    const members = family ? await db.members.where('family_id').equals(family.id).toArray() : []

    // 获取所有家庭成员的饮食记录
    const allMeals: MealRecord[] = []
    for (const m of members) {
      const meals = await db.meals.where('member_id').equals(m.id).toArray()
      for (const meal of meals) {
        meal.food_items = await db.foodItems.where('meal_id').equals(meal.id).toArray()
        allMeals.push(meal)
      }
    }

    // 获取所有家庭成员的血糖记录
    const allGlucose: GlucoseRecord[] = []
    for (const m of members) {
      const records = await db.glucose.where('member_id').equals(m.id).toArray()
      allGlucose.push(...records)
    }

    const data: ExportData = {
      version: 1,
      exported_at: new Date().toISOString(),
      exported_by: member?.name || '未知',
      family: family || null,
      members,
      meals: allMeals,
      glucose: allGlucose,
    }

    const json = JSON.stringify(data, null, 2)
    return new Blob([json], { type: 'application/json' })
  },

  /** 下载导出文件 */
  async downloadExport(memberId: string): Promise<void> {
    const blob = await this.exportAll(memberId)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const now = new Date().toISOString().slice(0, 10)
    a.download = `血糖数据_${now}.json`
    a.click()
    URL.revokeObjectURL(url)
  },

  /** 验证导入数据 */
  validateImport(data: unknown): data is ExportData {
    if (!data || typeof data !== 'object') return false
    const d = data as any
    return (
      d.version === 1 &&
      Array.isArray(d.members) &&
      Array.isArray(d.meals) &&
      Array.isArray(d.glucose)
    )
  },

  /** 从 JSON 文件读取数据 */
  async readImportFile(file: File): Promise<ExportData> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result as string)
          if (!transferService.validateImport(data)) {
            reject(new Error('文件格式不正确'))
            return
          }
          resolve(data)
        } catch {
          reject(new Error('无法解析文件，请确认是有效的导出文件'))
        }
      }
      reader.onerror = () => reject(new Error('文件读取失败'))
      reader.readAsText(file)
    })
  },

  /** 导入数据到本地数据库（合并，不覆盖已有记录） */
  async importData(data: ExportData): Promise<{ members: number; meals: number; glucose: number }> {
    let membersCount = 0
    let mealsCount = 0
    let glucoseCount = 0

    // 导入家庭
    if (data.family) {
      const exists = await db.families.get(data.family.id)
      if (!exists) {
        await db.families.put(data.family)
      }
    }

    // 导入成员
    for (const member of data.members) {
      const exists = await db.members.get(member.id)
      if (!exists) {
        await db.members.put(member)
        membersCount++
      }
    }

    // 导入饮食记录
    for (const meal of data.meals) {
      const exists = await db.meals.get(meal.id)
      if (!exists) {
        const foodItems = meal.food_items || []
        // 去除 food_items 字段再存 meal
        const { food_items: _, ...mealData } = meal as any
        await db.meals.put({ ...mealData, synced: false })
        // 存 food_items
        if (foodItems.length) {
          await db.foodItems.bulkPut(foodItems)
        }
        mealsCount++
      }
    }

    // 导入血糖记录
    for (const record of data.glucose) {
      const exists = await db.glucose.get(record.id)
      if (!exists) {
        await db.glucose.put({ ...record, synced: false })
        glucoseCount++
      }
    }

    return { members: membersCount, meals: mealsCount, glucose: glucoseCount }
  },
}
