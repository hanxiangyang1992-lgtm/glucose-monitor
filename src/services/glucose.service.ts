import { db } from '@/db'
import { generateId } from '@/utils/nutrition'
import type { GlucoseRecord, GlucosePeriod } from '@/types'
import { GLUCOSE_RANGES } from '@/types'
import { getToday, formatDate } from '@/utils/date'

export const glucoseService = {
  /**
   * 添加血糖记录
   * 自动判断 is_abnormal（根据 GLUCOSE_RANGES 对应时段范围）
   */
  async addRecord(
    data: Omit<GlucoseRecord, 'id' | 'is_abnormal' | 'synced' | 'created_at'>
  ): Promise<GlucoseRecord> {
    const range = GLUCOSE_RANGES[data.period]
    const is_abnormal = data.value < range.min || data.value > range.max

    const record: GlucoseRecord = {
      id: generateId(),
      member_id: data.member_id,
      value: data.value,
      period: data.period,
      meal_type: data.meal_type,
      note: data.note,
      is_abnormal,
      synced: false,
      recorded_at: data.recorded_at,
      created_at: new Date().toISOString(),
    }

    await db.glucose.add(record)

    // 自动同步到云端
    const { syncService, isSyncAvailable } = await import('@/services/sync.service')
    if (isSyncAvailable()) {
      syncService.uploadGlucose(record).catch(() => {})
    }
    // GitHub Gist 同步
    const { isGistSyncConfigured, githubSyncService } = await import('@/services/gist-sync.service')
    if (isGistSyncConfigured()) {
      githubSyncService.pushData(data.member_id).catch(() => {})
    }
    // URL 哈希自动更新（分享链接）
    const { updateUrlHash } = await import('@/services/url-share.service')
    updateUrlHash(data.member_id).catch(() => {})

    return record
  },

  /**
   * 获取某用户的血糖记录（按时间倒序）
   */
  async getRecords(
    memberId: string,
    options?: { startDate?: string; endDate?: string; period?: GlucosePeriod; limit?: number }
  ): Promise<GlucoseRecord[]> {
    let query = db.glucose.where('member_id').equals(memberId)

    let records = await query.toArray()

    // 按日期范围过滤
    if (options?.startDate) {
      records = records.filter(r => r.recorded_at >= options.startDate!)
    }
    if (options?.endDate) {
      const endDate = options.endDate + 'T23:59:59.999Z'
      records = records.filter(r => r.recorded_at <= endDate)
    }

    // 按时段过滤
    if (options?.period) {
      records = records.filter(r => r.period === options.period)
    }

    // 按时间倒序排序
    records.sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime())

    // 限制数量
    if (options?.limit) {
      records = records.slice(0, options.limit)
    }

    return records
  },

  /**
   * 获取今日血糖记录
   */
  async getTodayRecords(memberId: string): Promise<GlucoseRecord[]> {
    const today = getToday()
    return this.getRecords(memberId, { startDate: today, endDate: today })
  },

  /**
   * 更新记录
   */
  async updateRecord(id: string, data: Partial<GlucoseRecord>): Promise<void> {
    // 如果更新了 value 或 period，重新判断 is_abnormal
    if (data.value !== undefined || data.period !== undefined) {
      const existing = await db.glucose.get(id)
      if (existing) {
        const period = data.period ?? existing.period
        const value = data.value ?? existing.value
        const range = GLUCOSE_RANGES[period]
        data.is_abnormal = value < range.min || value > range.max
      }
    }
    await db.glucose.update(id, data)
  },

  /**
   * 删除记录
   */
  async deleteRecord(id: string): Promise<void> {
    await db.glucose.delete(id)
  },

  /**
   * 获取统计数据
   */
  async getStats(
    memberId: string,
    days: number
  ): Promise<{
    average: number
    min: number
    max: number
    inRangeCount: number
    totalCount: number
    inRangePct: number
    records: GlucoseRecord[]
  }> {
    const now = new Date()
    const startDate = new Date(now)
    startDate.setDate(now.getDate() - days + 1)
    const startDateStr = formatDate(startDate)

    const records = await this.getRecords(memberId, { startDate: startDateStr })

    if (records.length === 0) {
      return { average: 0, min: 0, max: 0, inRangeCount: 0, totalCount: 0, inRangePct: 0, records: [] }
    }

    const values = records.map(r => r.value)
    const sum = values.reduce((a, b) => a + b, 0)
    const average = Math.round((sum / values.length) * 10) / 10
    const min = Math.min(...values)
    const max = Math.max(...values)
    const inRangeCount = records.filter(r => !r.is_abnormal).length
    const totalCount = records.length
    const inRangePct = Math.round((inRangeCount / totalCount) * 100)

    return { average, min, max, inRangeCount, totalCount, inRangePct, records }
  },
}
