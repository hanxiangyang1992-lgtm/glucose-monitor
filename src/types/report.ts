export interface WeeklyReport {
  id: string
  member_id: string
  period_start: string
  period_end: string
  avg_glucose: number
  glucose_in_range_pct: number
  avg_daily_calories: number
  diet_diversity_score: number
  avg_health_score: number
  recommendations: string[]
  created_at: string
}
