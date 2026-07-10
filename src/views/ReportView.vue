<template>
  <div class="report-page">
    <van-nav-bar title="健康报告" fixed placeholder />

    <div class="page-body">
      <van-pull-refresh v-model="isRefreshing" @refresh="onRefresh">
        <!-- 周期选择 -->
        <van-tabs v-model:active="periodDays" shrink sticky offset-top="46" @change="onPeriodChange">
          <van-tab title="近7天" :name="7" />
          <van-tab title="近30天" :name="30" />
        </van-tabs>

        <!-- 血糖统计 -->
        <div class="section-card" v-if="glucoseStore.stats">
          <div class="section-title">📊 血糖概况</div>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-num">{{ glucoseStore.stats.average.toFixed(1) }}</div>
              <div class="stat-desc">平均血糖<br/>mmol/L</div>
            </div>
            <div class="stat-item">
              <div class="stat-num green">{{ glucoseStore.stats.inRangePct }}%</div>
              <div class="stat-desc">血糖达标率</div>
            </div>
            <div class="stat-item">
              <div class="stat-num">{{ glucoseStore.stats.totalCount }}</div>
              <div class="stat-desc">测量次数</div>
            </div>
            <div class="stat-item">
              <div class="stat-num red">{{ statsAbnormalCount }}</div>
              <div class="stat-desc">异常次数</div>
            </div>
          </div>

          <!-- 趋势图 -->
          <div v-if="glucoseStore.stats.records.length > 0" class="trend-section">
            <div class="trend-title">血糖趋势</div>
            <GlucoseTrend
              :records="glucoseStore.stats.records"
              :days="periodDays"
            />
          </div>
        </div>

        <!-- 饮食统计 -->
        <div class="section-card" v-if="mealStats">
          <div class="section-title">🍽 饮食统计</div>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-num">{{ mealStats.mealCount }}</div>
              <div class="stat-desc">记录餐次</div>
            </div>
            <div class="stat-item">
              <div class="stat-num green">{{ mealStats.avgCalories }}</div>
              <div class="stat-desc">日均热量<br/>kcal</div>
            </div>
            <div class="stat-item">
              <div class="stat-num orange">{{ mealStats.avgScore }}</div>
              <div class="stat-desc">平均评分</div>
            </div>
            <div class="stat-item">
              <div class="stat-num red">{{ mealStats.highRiskCount }}</div>
              <div class="stat-desc">高风险餐次</div>
            </div>
          </div>
        </div>

        <!-- 长期优化建议 -->
        <div class="section-card advice-section" v-if="longTermAdvice.length > 0">
          <div class="section-title">💡 长期饮食优化建议</div>
          <div class="advice-list">
            <div
              v-for="(advice, idx) in longTermAdvice"
              :key="idx"
              class="advice-item"
              :class="advice.level"
            >
              <div class="advice-level-tag">
                <van-tag
                  :type="advice.level === 'warning' ? 'warning' : advice.level === 'danger' ? 'danger' : 'primary'"
                  size="small"
                >
                  {{ advice.level === 'warning' ? '注意' : advice.level === 'danger' ? '改善' : '建议' }}
                </van-tag>
              </div>
              <div class="advice-content">{{ advice.text }}</div>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <van-empty
          v-if="!glucoseStore.stats && !mealStats"
          description="记录更多数据，获取个性化健康报告"
          image="search"
        />
      </van-pull-refresh>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { useGlucoseStore } from '@/stores/glucose.store'
import { useMealStore } from '@/stores/meal.store'
import GlucoseTrend from '@/components/glucose/GlucoseTrend.vue'

defineOptions({ name: 'ReportView' })

const authStore = useAuthStore()
const glucoseStore = useGlucoseStore()
const mealStore = useMealStore()

const periodDays = ref(7)
const isRefreshing = ref(false)

const statsAbnormalCount = computed(() => {
  if (!glucoseStore.stats) return 0
  return glucoseStore.stats.totalCount - glucoseStore.stats.inRangeCount
})

const mealStats = computed(() => {
  const meals = mealStore.records
  if (meals.length === 0) return null

  const totalCal = meals.reduce((s, m) => s + m.total_calories, 0)
  const scoredMeals = meals.filter(m => m.health_score !== undefined)
  const avgScore = scoredMeals.length > 0
    ? Math.round(scoredMeals.reduce((s, m) => s + (m.health_score || 0), 0) / scoredMeals.length)
    : 0
  const highRiskCount = scoredMeals.filter(m => (m.health_score || 0) < 60).length
  const days = periodDays.value
  const avgCalories = Math.round(totalCal / Math.max(1, days))

  return {
    mealCount: meals.length,
    avgCalories,
    avgScore,
    highRiskCount,
    meals,
  }
})

// 长期优化建议
interface AdviceItem {
  text: string
  level: 'info' | 'warning' | 'danger'
}

const longTermAdvice = computed<AdviceItem[]>(() => {
  const advice: AdviceItem[] = []

  // 血糖分析
  if (glucoseStore.stats) {
    const { average, inRangePct } = glucoseStore.stats
    if (inRangePct < 50) {
      advice.push({
        text: '近' + periodDays.value + '天血糖达标率仅' + inRangePct + '%，显著偏低。建议严格控制饮食，增加血糖监测频率（每天至少3次），并在医生指导下调整用药方案。',
        level: 'danger',
      })
    } else if (inRangePct < 75) {
      advice.push({
        text: '血糖达标率' + inRangePct + '%，还有提升空间。关注餐后血糖峰值，适当调整每餐主食份量。',
        level: 'warning',
      })
    } else if (inRangePct >= 85) {
      advice.push({
        text: '血糖达标率' + inRangePct + '%表现良好！保持规律作息和饮食习惯，定期复检。',
        level: 'info',
      })
    }

    if (average > 8.0) {
      advice.push({
        text: '平均血糖' + average.toFixed(1) + ' mmol/L偏高。建议：每餐主食减1/3量，增加蔬菜比例，餐后坚持散步15-30分钟。',
        level: 'danger',
      })
    } else if (average > 7.0) {
      advice.push({
        text: '平均血糖' + average.toFixed(1) + ' mmol/L略高。多用杂粮代替精制米面，注意控制水果摄入量和时机。',
        level: 'warning',
      })
    }
  }

  // 饮食分析
  if (mealStats) {
    const { avgScore, highRiskCount, avgCalories, meals } = mealStats

    if (highRiskCount >= 3) {
      advice.push({
        text: '近' + periodDays.value + '天有' + highRiskCount + '餐高风险饮食。建议减少外出就餐和高油高糖食物，优选蒸、煮、炖烹饪方式。',
        level: 'danger',
      })
    }

    if (avgScore < 60) {
      advice.push({
        text: '整体饮食评分偏低。参考建议：早餐用全麦面包/燕麦替代精制面食；午餐保证蛋白质+蔬菜各占1/3；晚餐清淡少油少盐。',
        level: 'warning',
      })
    }

    // 检查碳水是否过高
    const carbMeals = meals.filter(m => {
      const carbCal = m.total_carbs * 4
      return m.total_calories > 0 && (carbCal / m.total_calories) > 0.6
    })
    if (carbMeals.length >= 3) {
      advice.push({
        text: '有' + carbMeals.length + '餐碳水化合物占比过高（>60%），可用糙米、小米、山药、玉米等低GI主食替代部分米饭/面食。',
        level: 'warning',
      })
    }

    if (avgCalories < 1200 && meals.length >= 5) {
      advice.push({
        text: '日均热量' + avgCalories + 'kcal偏低，注意保证营养摄入充足，避免因过度节食导致低血糖风险。',
        level: 'warning',
      })
    }
  }

  // 通用建议
  if (advice.length === 0) {
    advice.push({
      text: '继续保持均衡饮食和规律监测，记录更多数据后系统将提供更精准的个性化建议。',
      level: 'info',
    })
  }

  return advice
})

async function loadData() {
  const days = periodDays.value
  await Promise.all([
    glucoseStore.loadStats(days),
    mealStore.loadRecords(authStore.viewingMemberId),
  ])
}

function onPeriodChange() {
  loadData()
}

async function onRefresh() {
  await loadData()
  isRefreshing.value = false
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.report-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 80px;
}

.section-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  margin: 12px 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: #333;
  margin-bottom: 14px;
}

.stats-grid {
  display: flex;
}

.stat-item {
  flex: 1;
  text-align: center;
}

.stat-num {
  font-size: 26px;
  font-weight: 800;
  color: #333;
  line-height: 1.2;
}

.stat-num.green { color: #07c160; }
.stat-num.red { color: #ee0a24; }
.stat-num.orange { color: #ff9800; }

.stat-desc {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.trend-section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #f5f5f5;
}

.trend-title {
  font-size: 14px;
  font-weight: 600;
  color: #666;
  margin-bottom: 8px;
}

.advice-section {
  background: linear-gradient(135deg, #fffbe6, #fff8e1);
  border: 1px solid #ffeeba;
}

.advice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.advice-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: white;
}

.advice-item.danger {
  border-left: 3px solid #ee0a24;
}

.advice-item.warning {
  border-left: 3px solid #ff9800;
}

.advice-item.info {
  border-left: 3px solid #1989fa;
}

.advice-level-tag {
  flex-shrink: 0;
  padding-top: 2px;
}

.advice-content {
  font-size: 14px;
  color: #555;
  line-height: 1.6;
}
</style>