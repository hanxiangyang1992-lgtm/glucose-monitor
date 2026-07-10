export type GlucosePeriod = 'fasting' | 'before_meal' | 'after_1h' | 'after_2h' | 'bedtime'

export interface GlucoseRecord {
  id: string
  member_id: string
  value: number          // mmol/L
  period: GlucosePeriod
  meal_type?: import('./meal').MealType  // 关联哪一餐
  note?: string
  is_abnormal: boolean
  synced: boolean
  recorded_at: string    // ISO timestamp
  created_at: string
}

// 血糖正常范围参考值
export const GLUCOSE_RANGES: Record<GlucosePeriod, { min: number; max: number; label: string }> = {
  fasting: { min: 3.9, max: 6.1, label: '空腹' },
  before_meal: { min: 3.9, max: 6.1, label: '餐前' },
  after_1h: { min: 3.9, max: 11.1, label: '餐后1小时' },
  after_2h: { min: 3.9, max: 7.8, label: '餐后2小时' },
  bedtime: { min: 3.9, max: 7.0, label: '睡前' },
}
