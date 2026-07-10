import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { GlucoseRecord, GlucosePeriod } from '@/types'
import { glucoseService } from '@/services/glucose.service'
import { useAuthStore } from './auth.store'

export const useGlucoseStore = defineStore('glucose', () => {
  const records = ref<GlucoseRecord[]>([])
  const todayRecords = ref<GlucoseRecord[]>([])
  const stats = ref<{
    average: number
    min: number
    max: number
    inRangeCount: number
    totalCount: number
    inRangePct: number
    records: GlucoseRecord[]
  } | null>(null)
  const isLoading = ref(false)

  /** 加载记录（支持过滤） */
  async function loadRecords(options?: {
    startDate?: string
    endDate?: string
    period?: GlucosePeriod
    limit?: number
  }) {
    const authStore = useAuthStore()
    const memberId = authStore.viewingMemberId
    if (!memberId) return

    isLoading.value = true
    try {
      records.value = await glucoseService.getRecords(memberId, options)
    } finally {
      isLoading.value = false
    }
  }

  /** 加载今日记录 */
  async function loadTodayRecords() {
    const authStore = useAuthStore()
    const memberId = authStore.viewingMemberId
    if (!memberId) return

    isLoading.value = true
    try {
      todayRecords.value = await glucoseService.getTodayRecords(memberId)
    } finally {
      isLoading.value = false
    }
  }

  /** 添加记录并刷新 */
  async function addRecord(
    data: Omit<GlucoseRecord, 'id' | 'is_abnormal' | 'synced' | 'created_at'>
  ): Promise<GlucoseRecord> {
    const record = await glucoseService.addRecord(data)
    // 刷新今日记录和列表
    await Promise.all([loadTodayRecords(), loadRecords()])
    return record
  }

  /** 删除并刷新 */
  async function deleteRecord(id: string) {
    await glucoseService.deleteRecord(id)
    await Promise.all([loadTodayRecords(), loadRecords()])
  }

  /** 加载统计数据 */
  async function loadStats(days: number) {
    const authStore = useAuthStore()
    const memberId = authStore.viewingMemberId
    if (!memberId) return

    isLoading.value = true
    try {
      stats.value = await glucoseService.getStats(memberId, days)
    } finally {
      isLoading.value = false
    }
  }

  return {
    records,
    todayRecords,
    stats,
    isLoading,
    loadRecords,
    loadTodayRecords,
    addRecord,
    deleteRecord,
    loadStats,
  }
})
