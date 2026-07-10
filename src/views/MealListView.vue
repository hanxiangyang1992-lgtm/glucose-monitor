<template>
  <div class="meal-list-page">
    <van-nav-bar title="饮食记录" fixed placeholder>
      <template #right>
        <van-icon name="plus" size="22" color="#07c160" @click="router.push('/meals/add')" />
      </template>
    </van-nav-bar>

    <div class="page-body">
      <van-pull-refresh v-model="isRefreshing" @refresh="onRefresh">
        <!-- 日期筛选 -->
        <van-tabs v-model:active="filterTab" shrink sticky offset-top="46" @change="onFilterChange">
          <van-tab title="全部" />
          <van-tab title="早餐" />
          <van-tab title="午餐" />
          <van-tab title="晚餐" />
        </van-tabs>

        <!-- 按日期分组的记录 -->
        <template v-if="groupedMeals.length">
          <div v-for="group in groupedMeals" :key="group.date" class="date-group">
            <div class="date-header">
              <span>{{ group.dateLabel }}</span>
              <span class="date-total">
                共 {{ group.totalCal }} kcal
              </span>
            </div>
            <MealCard
              v-for="meal in group.meals"
              :key="meal.id"
              :meal="meal"
              @delete="handleDelete"
              @click="router.push('/meals/add')"
            />
          </div>
        </template>

        <van-empty
          v-else-if="!mealStore.isLoading"
          description="暂无饮食记录，点击右上角 + 开始记录"
          image="search"
        >
          <van-button type="primary" round size="small" @click="router.push('/meals/add')">
            记录饮食
          </van-button>
        </van-empty>
      </van-pull-refresh>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useAuthStore } from '@/stores/auth.store'
import { useMealStore } from '@/stores/meal.store'
import MealCard from '@/components/meal/MealCard.vue'
import { formatDate } from '@/utils/date'
import type { MealType } from '@/types'

defineOptions({ name: 'MealListView' })

const router = useRouter()
const authStore = useAuthStore()
const mealStore = useMealStore()

const filterTab = ref(0)
const isRefreshing = ref(false)

const mealTypeFilters: (MealType | null)[] = [null, 'breakfast', 'lunch', 'dinner']

const groupedMeals = computed(() => {
  const groups: Record<string, typeof mealStore.records.value> = {}
  for (const meal of mealStore.records) {
    const date = formatDate(meal.meal_time)
    if (!groups[date]) groups[date] = []
    groups[date].push(meal)
  }

  return Object.entries(groups)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, meals]) => {
      const today = formatDate(new Date())
      const yesterday = formatDate(new Date(Date.now() - 86400000))
      let dateLabel = date
      if (date === today) dateLabel = '今天'
      else if (date === yesterday) dateLabel = '昨天'
      const totalCal = meals.reduce((sum, m) => sum + m.total_calories, 0)
      return { date, dateLabel, meals, totalCal: Math.round(totalCal) }
    })
})

async function loadData() {
  const memberId = authStore.viewingMemberId
  if (!memberId) return

  const filterType = mealTypeFilters[filterTab.value] || undefined
  await mealStore.loadRecords(memberId, { mealType: filterType })
}

function onFilterChange() {
  loadData()
}

async function handleDelete(id: string) {
  try {
    await mealStore.deleteMeal(id, authStore.viewingMemberId)
    showToast({ message: '已删除', type: 'success' })
  } catch {
    showToast({ message: '删除失败', type: 'fail' })
  }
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
.meal-list-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 80px;
}

.date-group {
  margin-bottom: 8px;
}

.date-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px 6px;
  font-size: 14px;
  font-weight: 700;
  color: #666;
}

.date-total {
  font-size: 13px;
  color: #07c160;
  font-weight: 500;
}
</style>
