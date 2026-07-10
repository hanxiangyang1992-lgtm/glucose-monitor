<template>
  <div class="home-page">
    <!-- URL 分享数据检测横幅 -->
    <div class="url-share-banner" v-if="showUrlBanner">
      <span class="banner-text">检测到家人分享的最新数据</span>
      <van-button size="small" type="primary" round :loading="isUrlImporting" @click="handleUrlImport">
        同步
      </van-button>
    </div>

    <!-- 日期 + 成员信息 -->
    <div class="home-header">
      <div class="header-left">
        <span class="date-text">{{ todayStr }}</span>
        <span class="greeting-text">{{ greetingText }}</span>
      </div>
      <div class="header-right" v-if="authStore.familyMembers.length > 1">
        <van-dropdown-menu active-color="#07c160">
          <van-dropdown-item v-model="selectedMemberId" :options="memberOptions" @change="onMemberChange" />
        </van-dropdown-menu>
      </div>
    </div>

    <van-pull-refresh v-model="isRefreshing" @refresh="onRefresh">
      <!-- 血糖概览卡片 -->
      <div class="glucose-overview-card" @click="router.push('/glucose')">
        <div class="card-label">
          <van-icon name="chart-trending-o" size="16" />
          <span>今日血糖</span>
        </div>
        <div v-if="latestGlucose" class="glucose-main">
          <span class="glucose-number" :class="glucoseStatusClass">{{ latestGlucose.value.toFixed(1) }}</span>
          <span class="glucose-unit">mmol/L</span>
          <van-tag :type="latestGlucose.is_abnormal ? 'danger' : 'success'" size="medium" class="glucose-tag">
            {{ latestGlucose.is_abnormal ? '异常' : '正常' }}
          </van-tag>
        </div>
        <div v-else class="glucose-empty">
          <span class="empty-hint">暂无记录，点击记录</span>
          <van-icon name="arrow" size="14" color="#999" />
        </div>
        <div class="card-footer">
          <span>{{ todayGlucoseCount }} 次记录</span>
          <van-button size="small" round type="primary" @click.stop="router.push('/glucose/add')">
            记血糖
          </van-button>
        </div>
      </div>

      <!-- 今日三餐 -->
      <div class="meals-section">
        <div class="section-header">
          <span class="section-title">今日饮食</span>
          <van-button size="small" round type="primary" @click="router.push('/meals/add')">
            记饮食
          </van-button>
        </div>

        <div v-if="todayMeals.length > 0" class="meal-cards">
          <div
            v-for="meal in todayMeals"
            :key="meal.id"
            class="meal-item"
            @click="router.push('/meals')"
          >
            <div class="meal-header">
              <van-tag :type="mealTagType(meal.meal_type)" size="medium">
                {{ mealTypeLabel(meal.meal_type) }}
              </van-tag>
              <span class="meal-time">{{ formatTime(meal.meal_time) }}</span>
            </div>
            <div class="meal-foods">
              <span v-for="item in meal.food_items.slice(0, 5)" :key="item.id" class="food-chip">
                {{ item.name }}
              </span>
              <span v-if="meal.food_items.length > 5" class="food-more">
                +{{ meal.food_items.length - 5 }}
              </span>
              <span v-if="meal.food_items.length === 0" class="food-empty">未记录具体食物</span>
            </div>
            <div class="meal-nutrition">
              <span>{{ meal.total_calories }} kcal</span>
              <span v-if="meal.health_score !== undefined" class="health-score" :class="scoreClass(meal.health_score)">
                {{ meal.health_score }}分
              </span>
            </div>
            <div v-if="meal.advice" class="meal-advice">
              💡 {{ meal.advice }}
            </div>
          </div>
        </div>

        <!-- 空状态：显示三餐占位 -->
        <div v-else class="meal-placeholders">
          <div
            v-for="mt in mealSlots"
            :key="mt.type"
            class="meal-placeholder"
            @click="goAddMeal(mt.type)"
          >
            <div class="placeholder-icon">
              <van-icon :name="mt.icon" size="24" color="#ccc" />
            </div>
            <div class="placeholder-label">{{ mt.label }}</div>
            <div class="placeholder-hint">点击记录</div>
          </div>
        </div>
      </div>

      <!-- 今日总营养 -->
      <div v-if="todayNutrition.total_calories > 0" class="nutrition-card">
        <div class="card-label">今日摄入</div>
        <div class="nutrition-grid">
          <div class="nutrition-item">
            <span class="n-value">{{ todayNutrition.total_calories }}</span>
            <span class="n-label">热量(kcal)</span>
          </div>
          <div class="nutrition-item">
            <span class="n-value carbs">{{ todayNutrition.total_carbs }}g</span>
            <span class="n-label">碳水</span>
          </div>
          <div class="nutrition-item">
            <span class="n-value protein">{{ todayNutrition.total_protein }}g</span>
            <span class="n-label">蛋白质</span>
          </div>
          <div class="nutrition-item">
            <span class="n-value fat">{{ todayNutrition.total_fat }}g</span>
            <span class="n-label">脂肪</span>
          </div>
        </div>
      </div>

      <!-- 今日饮食总评 -->
      <div v-if="todayAdvice" class="advice-card">
        <div class="advice-icon">{{ todayAdvice.icon }}</div>
        <div class="advice-content">
          <div class="advice-title">{{ todayAdvice.title }}</div>
          <div class="advice-text">{{ todayAdvice.text }}</div>
        </div>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useGlucoseStore } from '@/stores/glucose.store'
import { useMealStore } from '@/stores/meal.store'
import { formatDate, formatTime } from '@/utils/date'
import { showToast } from 'vant'
import type { MealType } from '@/types'
import { hasUrlShareData, getUrlShareSummary, importFromUrlHash, clearUrlHash } from '@/services/url-share.service'

defineOptions({ name: 'HomeView' })

const router = useRouter()
const authStore = useAuthStore()
const glucoseStore = useGlucoseStore()
const mealStore = useMealStore()

const isRefreshing = ref(false)

// 成员切换
const selectedMemberId = ref(authStore.viewingMemberId)
const memberOptions = computed(() =>
  authStore.familyMembers.map(m => ({ text: m.name, value: m.id }))
)

function onMemberChange(value: string) {
  authStore.switchViewingMember(value)
}

// 日期
const todayStr = computed(() => {
  const d = new Date()
  const weekDays = ['日', '一', '二', '三', '四', '五', '六']
  return `${formatDate(d)} 星期${weekDays[d.getDay()]}`
})

const greetingText = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，注意休息'
  if (hour < 9) return '早上好，记得测空腹血糖'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好，别忘了记录午餐'
  if (hour < 18) return '下午好'
  return '晚上好，晚餐尽量清淡'
})

// 血糖数据
const latestGlucose = computed(() => {
  return glucoseStore.todayRecords.length > 0
    ? glucoseStore.todayRecords[0]
    : null
})

const todayGlucoseCount = computed(() => glucoseStore.todayRecords.length)

const glucoseStatusClass = computed(() => {
  if (!latestGlucose.value) return ''
  if (latestGlucose.value.is_abnormal) {
    const range = latestGlucose.value.value > 0 ? 'high' : 'low'
    return range
  }
  return 'normal'
})

// 饮食数据
const todayMeals = computed(() => mealStore.todayRecords)

const mealSlots = [
  { type: 'breakfast' as MealType, label: '早餐', icon: 'sunrise-o' },
  { type: 'lunch' as MealType, label: '午餐', icon: 'sun-o' },
  { type: 'dinner' as MealType, label: '晚餐', icon: 'moon-o' },
]

function mealTypeLabel(type: MealType): string {
  const map: Record<MealType, string> = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }
  return map[type] ?? type
}

function mealTagType(type: MealType): string {
  const map: Record<MealType, string> = { breakfast: 'primary', lunch: 'success', dinner: 'warning', snack: 'default' }
  return map[type] ?? 'default'
}

function scoreClass(score: number): string {
  if (score >= 80) return 'score-good'
  if (score >= 60) return 'score-ok'
  return 'score-bad'
}

function goAddMeal(type: MealType) {
  router.push(`/meals/add?type=${type}`)
}

// 今日总营养
const todayNutrition = computed(() => {
  let total_calories = 0, total_carbs = 0, total_protein = 0, total_fat = 0
  for (const meal of todayMeals.value) {
    total_calories += meal.total_calories || 0
    total_carbs += meal.total_carbs || 0
    total_protein += meal.total_protein || 0
    total_fat += meal.total_fat || 0
  }
  return {
    total_calories: Math.round(total_calories),
    total_carbs: Math.round(total_carbs * 10) / 10,
    total_protein: Math.round(total_protein * 10) / 10,
    total_fat: Math.round(total_fat * 10) / 10,
  }
})

// 今日饮食总评
const todayAdvice = computed(() => {
  const meals = todayMeals.value
  if (meals.length === 0) {
    return { icon: '📋', title: '开始记录饮食', text: '记录一日三餐，获得个性化饮食建议' }
  }

  const avgScore = meals.reduce((sum, m) => sum + (m.health_score || 0), 0) / meals.length
  const totalCarbs = todayNutrition.value.total_carbs

  if (avgScore >= 80) {
    return { icon: '🎉', title: '今日饮食表现优秀！', text: '饮食结构均衡，继续保持良好的饮食习惯。' }
  } else if (avgScore >= 60) {
    if (totalCarbs > 200) {
      return { icon: '⚠️', title: '碳水摄入偏高', text: '建议减少米饭、面食等精制碳水，多搭配蔬菜和蛋白质。' }
    }
    return { icon: '👍', title: '今日饮食基本合理', text: '总体不错，注意控制油盐摄入，多吃蔬菜。' }
  } else {
    if (totalCarbs > 250) {
      return { icon: '🚨', title: '碳水摄入过高！', text: '高碳水容易导致血糖飙升。建议将部分米饭替换为杂粮或薯类。' }
    }
    return { icon: '💊', title: '需要注意饮食结构', text: '建议增加蔬菜和优质蛋白，减少高GI食物，关注血糖变化。' }
  }
})

// 数据加载
async function loadData() {
  const memberId = authStore.viewingMemberId
  if (!memberId) return
  await Promise.all([
    glucoseStore.loadTodayRecords(),
    mealStore.loadTodayRecords(memberId),
  ])
}

async function onRefresh() {
  await loadData()
  isRefreshing.value = false
}

// 监听成员切换
watch(() => authStore.viewingMemberId, () => {
  selectedMemberId.value = authStore.viewingMemberId
  loadData()
})

onMounted(() => {
  loadData()
  checkUrlShare()
})

// ===== URL 哈希分享 =====
const showUrlBanner = ref(false)
const isUrlImporting = ref(false)

function checkUrlShare() {
  if (hasUrlShareData()) {
    const summary = getUrlShareSummary()
    if (summary && (summary.meals > 0 || summary.glucose > 0)) {
      showUrlBanner.value = true
    }
  }
}

async function handleUrlImport() {
  isUrlImporting.value = true
  try {
    showToast({ message: '正在同步数据...', type: 'loading', duration: 0 })
    const result = await importFromUrlHash()
    showUrlBanner.value = false
    clearUrlHash()
    await loadData()
    showToast({
      message: `同步完成！${result.meals}餐, ${result.glucose}条血糖`,
      type: 'success',
      duration: 2000,
    })
  } catch (err: any) {
    showToast({ message: err.message || '同步失败', type: 'fail' })
  } finally {
    isUrlImporting.value = false
  }
}
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 20px;
}

.home-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 8px 16px 4px;
}

.header-left {
  display: flex;
  flex-direction: column;
}

.date-text {
  font-size: 13px;
  color: #999;
}

.greeting-text {
  font-size: 20px;
  font-weight: 700;
  color: #1a1a1a;
  margin-top: 4px;
}

/* 血糖概览卡片 */
.glucose-overview-card {
  background: linear-gradient(135deg, #07c160, #05a04a);
  border-radius: 16px;
  padding: 16px 20px;
  margin: 12px 16px;
  color: white;
  cursor: pointer;
}

.card-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  opacity: 0.85;
  margin-bottom: 10px;
}

.glucose-main {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 12px;
}

.glucose-number {
  font-size: 48px;
  font-weight: 800;
  line-height: 1;
}

.glucose-number.high { color: #ffd666; }
.glucose-number.low { color: #91caff; }

.glucose-unit {
  font-size: 14px;
  opacity: 0.7;
}

.glucose-tag {
  margin-left: 8px;
}

.glucose-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  opacity: 0.7;
}

.empty-hint {
  font-size: 16px;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  opacity: 0.8;
}

.card-footer :deep(.van-button) {
  background: rgba(255,255,255,0.2);
  border-color: rgba(255,255,255,0.3);
  color: white;
}

/* 饮食区域 */
.meals-section {
  padding: 0 16px;
  margin-top: 8px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.section-title {
  font-size: 17px;
  font-weight: 700;
  color: #1a1a1a;
}

.meal-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.meal-item {
  background: white;
  border-radius: 12px;
  padding: 14px 16px;
  cursor: pointer;
}

.meal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.meal-time {
  font-size: 13px;
  color: #999;
}

.meal-foods {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.food-chip {
  background: #f5f5f5;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 13px;
  color: #333;
}

.food-more {
  font-size: 13px;
  color: #999;
  padding: 3px 6px;
}

.food-empty {
  font-size: 13px;
  color: #ccc;
}

.meal-nutrition {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #07c160;
  margin-bottom: 6px;
}

.health-score {
  font-size: 13px;
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 500;
}

.health-score.score-good { background: #f0f9f0; color: #07c160; }
.health-score.score-ok { background: #fffbe6; color: #ff9800; }
.health-score.score-bad { background: #fff0f0; color: #ee0a24; }

.meal-advice {
  font-size: 13px;
  color: #666;
  background: #f7f8fa;
  border-radius: 8px;
  padding: 8px 10px;
  line-height: 1.5;
}

/* 占位卡片 */
.meal-placeholders {
  display: flex;
  gap: 10px;
}

.meal-placeholder {
  flex: 1;
  background: white;
  border-radius: 12px;
  padding: 20px 8px;
  text-align: center;
  cursor: pointer;
  border: 1px dashed #ddd;
}

.placeholder-icon {
  margin-bottom: 8px;
}

.placeholder-label {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.placeholder-hint {
  font-size: 12px;
  color: #07c160;
}

/* 营养卡片 */
.nutrition-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  margin: 12px 16px;
}

.nutrition-grid {
  display: flex;
  margin-top: 10px;
}

.nutrition-item {
  flex: 1;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.n-value {
  font-size: 22px;
  font-weight: 700;
  color: #07c160;
}

.n-value.carbs { color: #ff9800; }
.n-value.protein { color: #1989fa; }
.n-value.fat { color: #ee0a24; }

.n-label {
  font-size: 12px;
  color: #999;
}

/* 饮食总评 */
.advice-card {
  background: linear-gradient(135deg, #fffbe6, #fff8e1);
  border-radius: 12px;
  padding: 16px;
  margin: 12px 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.advice-icon {
  font-size: 28px;
  flex-shrink: 0;
}

.advice-title {
  font-size: 15px;
  font-weight: 700;
  color: #333;
  margin-bottom: 4px;
}

.advice-text {
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}

/* URL 分享数据横幅 */
.url-share-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: #e6f7ff;
  border-bottom: 1px solid #91d5ff;
  padding: 8px 16px;
}

.url-share-banner .banner-text {
  font-size: 13px;
  color: #1890ff;
  flex: 1;
}
</style>
