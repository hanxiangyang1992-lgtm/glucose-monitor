<template>
  <div class="meal-add-page">
    <van-nav-bar
      title="记录饮食"
      left-arrow
      @click-left="goBack"
      fixed
      placeholder
    />

    <div class="page-body">
      <!-- 餐次选择 -->
      <div class="form-section">
        <div class="section-label">餐次</div>
        <van-radio-group v-model="mealType" direction="horizontal" class="meal-type-group">
          <van-radio name="breakfast">早餐</van-radio>
          <van-radio name="lunch">午餐</van-radio>
          <van-radio name="dinner">晚餐</van-radio>
          <van-radio name="snack">加餐</van-radio>
        </van-radio-group>
      </div>

      <!-- 时间选择 -->
      <div class="form-section">
        <van-field
          v-model="mealTimeStr"
          is-link
          readonly
          label="时间"
          @click="showTimePicker = true"
        />
        <van-popup v-model:show="showTimePicker" position="bottom" round>
          <van-time-picker
            v-model="currentTime"
            title="选择时间"
            @confirm="onTimeConfirm"
            @cancel="showTimePicker = false"
          />
        </van-popup>
      </div>

      <!-- 输入方式标签 -->
      <van-tabs v-model:active="inputTab" class="input-tabs">
        <van-tab title="🔍 搜索食物" />
        <van-tab title="📷 拍照" />
      </van-tabs>

      <!-- 搜索食物（默认） -->
      <div v-show="inputTab === 0">
        <FoodSearch
          ref="foodSearchRef"
          @update:selected="onManualFoodsChange"
        />
      </div>

      <!-- 拍照记录 -->
      <div v-show="inputTab === 1">
        <FoodCamera
          ref="foodCameraRef"
          @photo-taken="onPhotoTaken"
          @foods-recognized="onFoodsRecognized"
        />
        <!-- 已拍照片预览提示 -->
        <div v-if="photoThumbnail" class="photo-added-hint">
          <img :src="photoThumbnail" class="photo-thumb" />
          <span>餐食照片已就绪</span>
        </div>
      </div>

      <!-- 已选食物汇总 -->
      <div v-if="allFoods.length > 0" class="food-summary">
        <div class="section-label">
          已选食物 ({{ allFoods.length }})
        </div>
        <van-cell-group inset>
          <van-cell
            v-for="(item, idx) in allFoods"
            :key="idx"
            :title="item.name"
            :label="foodItemLabel(item)"
          >
            <template #right-icon>
              <van-icon
                name="cross"
                size="16"
                color="#999"
                @click="removeFood(idx)"
              />
            </template>
          </van-cell>
        </van-cell-group>

        <!-- 营养汇总 -->
        <div class="nutrition-summary">
          <div class="ns-item">
            <span class="ns-value">{{ totalNutrition.total_calories }}</span>
            <span class="ns-label">热量(kcal)</span>
          </div>
          <div class="ns-item">
            <span class="ns-value">{{ totalNutrition.total_carbs }}g</span>
            <span class="ns-label">碳水</span>
          </div>
          <div class="ns-item">
            <span class="ns-value">{{ totalNutrition.total_protein }}g</span>
            <span class="ns-label">蛋白质</span>
          </div>
          <div class="ns-item">
            <span class="ns-value">{{ totalNutrition.total_fat }}g</span>
            <span class="ns-label">脂肪</span>
          </div>
        </div>

        <!-- 健康评估 -->
        <div v-if="healthAssessment" class="health-assessment" :class="assessmentClass">
          <div class="ha-header">
            <span class="ha-score">{{ healthAssessment.score }}分</span>
            <van-tag :type="assessmentTagType" size="medium">
              {{ riskLevelLabel }}
            </van-tag>
          </div>
          <div class="ha-advice">{{ healthAssessment.advice }}</div>
          <div v-if="healthAssessment.details.length > 0" class="ha-details">
            <div v-for="(detail, idx) in healthAssessment.details" :key="idx" class="ha-detail-item">
              · {{ detail }}
            </div>
          </div>
        </div>
      </div>

      <!-- 备注 -->
      <div class="form-section">
        <van-field
          v-model="note"
          type="textarea"
          label="备注"
          placeholder="如：饭前吃、外出就餐等"
          :rows="2"
          autosize
          maxlength="100"
          show-word-limit
        />
      </div>

      <!-- 保存按钮 -->
      <div class="form-action">
        <van-button
          type="primary"
          block
          round
          size="large"
          :loading="isSaving"
          :disabled="allFoods.length === 0"
          @click="saveMeal"
        >
          {{ allFoods.length > 0 ? `保存记录 (${totalNutrition.total_calories}kcal)` : '请先添加食物' }}
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { useAuthStore } from '@/stores/auth.store'
import { useMealStore } from '@/stores/meal.store'
import { seedFoodDatabase } from '@/db/seed'
import { calculateTotalNutrition, assessMealHealth, generateId } from '@/utils/nutrition'
import { getMealTypeByTime, formatTime } from '@/utils/date'
import type { MealType, FoodItem, Food } from '@/types'
import FoodCamera from '@/components/meal/FoodCamera.vue'
import FoodSearch from '@/components/meal/FoodSearch.vue'
import type { SelectedFood } from '@/components/meal/FoodSearch.vue'

defineOptions({ name: 'MealAddView' })

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const mealStore = useMealStore()

const foodCameraRef = ref<InstanceType<typeof FoodCamera> | null>(null)
const foodSearchRef = ref<InstanceType<typeof FoodSearch> | null>(null)

// 表单数据
const inputTab = ref(0)
const mealType = ref<MealType>('breakfast')
const note = ref('')
const isSaving = ref(false)
const showTimePicker = ref(false)
const currentTime = ref(['12', '00'])

// 照片数据
const photoFile = ref<File | null>(null)
const photoThumbnail = ref<string | null>(null)

// 食物列表
const manualFoods = ref<Omit<FoodItem, 'id' | 'meal_id'>[]>([])

const allFoods = computed(() => manualFoods.value)

const mealTimeStr = computed(() => {
  return `${currentTime.value[0]}:${currentTime.value[1]}`
})

// 总营养
const totalNutrition = computed(() => {
  const items = allFoods.value as FoodItem[]
  return calculateTotalNutrition(items)
})

// 健康评估
const healthAssessment = computed(() => {
  if (allFoods.value.length === 0) return null
  return assessMealHealth(allFoods.value as FoodItem[])
})

const assessmentClass = computed(() => {
  if (!healthAssessment.value) return ''
  if (healthAssessment.value.riskLevel === 'high') return 'ha-high'
  if (healthAssessment.value.riskLevel === 'medium') return 'ha-medium'
  return 'ha-good'
})

const assessmentTagType = computed(() => {
  if (!healthAssessment.value) return 'default'
  if (healthAssessment.value.riskLevel === 'high') return 'danger'
  if (healthAssessment.value.riskLevel === 'medium') return 'warning'
  return 'success'
})

const riskLevelLabel = computed(() => {
  if (!healthAssessment.value) return ''
  const map = { low: '低风险', medium: '中风险', high: '高风险' }
  return map[healthAssessment.value.riskLevel]
})

function foodItemLabel(item: Omit<FoodItem, 'id' | 'meal_id'>): string {
  const ratio = item.portion / 100
  return `${item.portion}g · ${Math.round(item.calories * ratio)}kcal · 碳水${Math.round(item.carbs * ratio)}g · 蛋白${Math.round(item.protein * ratio)}g`
}

// 初始化
onMounted(async () => {
  // 初始化食物数据库种子数据
  await seedFoodDatabase()

  // 根据URL参数设置默认餐次
  const typeParam = route.query.type as string
  if (typeParam && ['breakfast', 'lunch', 'dinner', 'snack'].includes(typeParam)) {
    mealType.value = typeParam as MealType
  } else {
    mealType.value = getMealTypeByTime()
  }

  // 默认当前时间
  const now = new Date()
  currentTime.value = [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ]
})

function onTimeConfirm({ selectedValues }: { selectedValues: string[] }) {
  currentTime.value = selectedValues
  showTimePicker.value = false
}

// 拍照回调
function onPhotoTaken(file: File | null, thumbnail: string | null) {
  photoFile.value = file
  photoThumbnail.value = thumbnail
}

// AI 识别食物回调
function onFoodsRecognized(foods: Food[]) {
  // 将 AI 识别的食物添加到已选列表
  for (const f of foods) {
    manualFoods.value.push({
      name: f.name,
      food_id: (f as any).food_id || '',
      portion: 100, // 默认份量100g
      calories: f.calories || 0,
      carbs: f.carbs || 0,
      protein: f.protein || 0,
      fat: f.fat || 0,
    })
  }
  // 切换到搜索标签页查看已添加的食物
  inputTab.value = 0
}

// 手动选择食物回调
function onManualFoodsChange(foods: SelectedFood[]) {
  manualFoods.value = foods.map(f => ({
    name: f.name,
    food_id: f.food_id,
    portion: f.portion,
    calories: f.calories,
    carbs: f.carbs,
    protein: f.protein,
    fat: f.fat,
    fiber: f.fiber,
    gi_value: f.gi_value,
    source: 'database' as const,
  }))
}

function removeFood(idx: number) {
  manualFoods.value.splice(idx, 1)
  foodSearchRef.value?.clearSelected()
}

async function saveMeal() {
  if (allFoods.value.length === 0) {
    showToast({ message: '请先添加食物', type: 'fail' })
    return
  }

  isSaving.value = true
  try {
    const memberId = authStore.viewingMemberId
    const today = new Date().toISOString().slice(0, 10)
    const mealTimeISO = `${today}T${currentTime.value[0]}:${currentTime.value[1]}:00`

    const assessment = healthAssessment.value

    const meal = await mealStore.addMeal({
      member_id: memberId,
      meal_type: mealType.value,
      meal_time: mealTimeISO,
      photo_url: photoThumbnail.value || undefined,
      photo_thumbnail: photoThumbnail.value || undefined,
      food_items: allFoods.value.map(item => ({
        name: item.name,
        food_id: item.food_id,
        portion: item.portion,
        calories: item.calories,
        carbs: item.carbs,
        protein: item.protein,
        fat: item.fat,
        fiber: item.fiber,
        gi_value: item.gi_value,
        source: item.source || 'manual',
      })),
    })

    // 更新健康评分和建议到记录
    if (assessment) {
      const { db } = await import('@/db')
      await db.meals.update(meal.id, {
        health_score: assessment.score,
        advice: assessment.advice,
      })
    }

    // 提示
    if (assessment && assessment.riskLevel === 'high') {
      showDialog({
        title: '⚠️ 饮食提醒',
        message: `该餐评分${assessment.score}分，${assessment.advice}`,
        confirmButtonText: '我知道了',
      }).then(() => router.back())
    } else {
      showToast({ message: '✅ 记录成功', type: 'success' })
      setTimeout(() => router.back(), 600)
    }
  } catch (err: any) {
    showToast({ message: err?.message || '保存失败，请重试', type: 'fail' })
  } finally {
    isSaving.value = false
  }
}

function goBack() {
  if (allFoods.value.length > 0) {
    showDialog({
      title: '放弃记录？',
      message: '已选择的食物将不会被保存',
      showCancelButton: true,
      confirmButtonText: '放弃',
      cancelButtonText: '继续编辑',
    }).then(() => router.back()).catch(() => {})
  } else {
    router.back()
  }
}
</script>

<style scoped>
.meal-add-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 60px;
}

.form-section {
  margin-bottom: 6px;
}

.section-label {
  font-size: 16px;
  font-weight: 700;
  color: #333;
  padding: 14px 16px 8px;
}

.meal-type-group {
  padding: 0 16px;
}

.meal-type-group :deep(.van-radio) {
  margin-right: 16px;
}

.input-tabs {
  margin-top: 8px;
}

.input-tabs :deep(.van-tab) {
  font-size: 15px;
}

.food-summary {
  margin-top: 12px;
}

.nutrition-summary {
  display: flex;
  margin: 12px 16px;
  background: white;
  border-radius: 12px;
  padding: 14px 8px;
}

.ns-item {
  flex: 1;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ns-value {
  font-size: 20px;
  font-weight: 700;
  color: #07c160;
}

.ns-label {
  font-size: 12px;
  color: #999;
}

.health-assessment {
  margin: 8px 16px;
  border-radius: 12px;
  padding: 14px 16px;
}

.health-assessment.ha-good {
  background: #f0f9f0;
  border: 1px solid #d4edda;
}

.health-assessment.ha-medium {
  background: #fffbe6;
  border: 1px solid #ffeeba;
}

.health-assessment.ha-high {
  background: #fff0f0;
  border: 1px solid #f5c6cb;
}

.ha-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.ha-score {
  font-size: 24px;
  font-weight: 800;
  color: #333;
}

.ha-advice {
  font-size: 14px;
  color: #555;
  line-height: 1.6;
  margin-bottom: 6px;
}

.ha-details {
  margin-top: 6px;
}

.ha-detail-item {
  font-size: 13px;
  color: #888;
  line-height: 1.5;
}

.form-action {
  padding: 24px 16px;
}

.form-action .van-button {
  height: 56px;
  font-size: 17px;
  font-weight: 600;
}

.photo-added-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  margin: 0 16px;
  background: #f0faf4;
  border-radius: 8px;
  font-size: 14px;
  color: #07c160;
}

.photo-thumb {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
}
</style>
