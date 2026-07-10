<template>
  <div class="glucose-list-page">
    <!-- 顶部导航 -->
    <van-nav-bar title="血糖记录" fixed placeholder>
      <template #right>
        <van-icon name="plus" size="22" color="#07c160" @click="router.push('/glucose/add')" />
      </template>
    </van-nav-bar>

    <div class="page-body">
      <!-- 天数切换 Tab -->
      <van-tabs v-model:active="activeDays" shrink sticky offset-top="46" @change="onDaysChange">
        <van-tab title="近7天" :name="7" />
        <van-tab title="近30天" :name="30" />
      </van-tabs>

      <!-- 趋势图 -->
      <div class="section-card">
        <div class="section-title">血糖趋势</div>
        <GlucoseTrend
          v-if="glucoseStore.stats?.records?.length"
          :records="glucoseStore.stats.records"
          :days="activeDays"
        />
        <div v-else class="chart-empty">暂无趋势数据</div>
      </div>

      <!-- 统计摘要卡片 -->
      <div v-if="glucoseStore.stats" class="stats-card">
        <div class="stat-item">
          <div class="stat-value">{{ glucoseStore.stats.average.toFixed(1) }}</div>
          <div class="stat-label">平均值</div>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <div class="stat-value">{{ glucoseStore.stats.inRangePct }}%</div>
          <div class="stat-label">达标率</div>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <div class="stat-value high">{{ glucoseStore.stats.max.toFixed(1) }}</div>
          <div class="stat-label">最高</div>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <div class="stat-value low">{{ glucoseStore.stats.min.toFixed(1) }}</div>
          <div class="stat-label">最低</div>
        </div>
      </div>

      <!-- 记录列表 -->
      <div class="records-section">
        <div class="section-title" style="padding: 0 16px; margin-bottom: 10px;">历史记录</div>

        <template v-if="groupedRecords.length">
          <div v-for="group in groupedRecords" :key="group.date" class="date-group">
            <div class="date-header">{{ group.dateLabel }}</div>
            <GlucoseCard
              v-for="record in group.records"
              :key="record.id"
              :record="record"
              @delete="handleDelete"
            />
          </div>
        </template>

        <van-empty
          v-else
          description="暂无血糖记录，点击右上角 + 开始记录"
          image="search"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useGlucoseStore } from '@/stores/glucose.store'
import GlucoseTrend from '@/components/glucose/GlucoseTrend.vue'
import GlucoseCard from '@/components/glucose/GlucoseCard.vue'
import { formatDate } from '@/utils/date'

const router = useRouter()
const glucoseStore = useGlucoseStore()
const activeDays = ref(7)

// 按日期分组记录
const groupedRecords = computed(() => {
  const groups: Record<string, typeof glucoseStore.records.value> = {}
  for (const record of glucoseStore.records) {
    const date = formatDate(record.recorded_at)
    if (!groups[date]) groups[date] = []
    groups[date].push(record)
  }

  return Object.entries(groups)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, records]) => {
      const today = formatDate(new Date())
      const yesterday = formatDate(new Date(Date.now() - 86400000))
      let dateLabel = date
      if (date === today) dateLabel = '今天'
      else if (date === yesterday) dateLabel = '昨天'
      return { date, dateLabel, records }
    })
})

async function loadData() {
  await Promise.all([
    glucoseStore.loadRecords(),
    glucoseStore.loadStats(activeDays.value),
  ])
}

function onDaysChange() {
  glucoseStore.loadStats(activeDays.value)
}

async function handleDelete(id: string) {
  try {
    await glucoseStore.deleteRecord(id)
    showToast({ message: '已删除', type: 'success' })
    // 重新加载统计
    glucoseStore.loadStats(activeDays.value)
  } catch {
    showToast({ message: '删除失败', type: 'fail' })
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.glucose-list-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 60px;
}

.section-card {
  background: #fff;
  margin: 12px;
  border-radius: 12px;
  padding: 14px 12px;
}

.section-title {
  font-size: 15px;
  font-weight: bold;
  color: #333;
  margin-bottom: 10px;
}

.chart-empty {
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ccc;
  font-size: 14px;
}

.stats-card {
  background: #fff;
  margin: 0 12px 12px;
  border-radius: 12px;
  padding: 16px 8px;
  display: flex;
  align-items: center;
}

.stat-item {
  flex: 1;
  text-align: center;
}

.stat-value {
  font-size: 22px;
  font-weight: bold;
  color: #07c160;
  margin-bottom: 4px;
}

.stat-value.high {
  color: #ee0a24;
}

.stat-value.low {
  color: #1989fa;
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.stat-divider {
  width: 1px;
  height: 28px;
  background: #f0f0f0;
}

.records-section {
  margin-top: 8px;
}

.date-group {
  margin-bottom: 12px;
}

.date-header {
  font-size: 14px;
  font-weight: bold;
  color: #666;
  padding: 8px 16px 6px;
}
</style>
