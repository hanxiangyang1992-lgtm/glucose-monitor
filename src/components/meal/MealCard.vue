<template>
  <van-swipe-cell>
    <div class="meal-card" @click="$emit('click')">
      <div class="meal-header">
        <van-tag :type="mealTagType" size="large">{{ mealLabel }}</van-tag>
        <span class="meal-time">{{ timeStr }}</span>
      </div>

      <div class="meal-body">
        <!-- 缩略图 -->
        <img
          v-if="meal.photo_thumbnail"
          :src="meal.photo_thumbnail"
          class="meal-thumb"
          alt="餐食照片"
        />

        <div class="meal-info">
          <div class="food-list">
            <span v-for="(item, idx) in displayFoods" :key="idx" class="food-name">
              {{ item }}
            </span>
            <span v-if="moreCount > 0" class="food-more">+{{ moreCount }}</span>
          </div>
          <div class="meal-summary">
            <span class="calories">{{ meal.total_calories }} kcal</span>
            <span v-if="meal.health_score !== undefined" class="score" :class="scoreClass">
              {{ meal.health_score }}分
            </span>
          </div>
        </div>
      </div>
    </div>

    <template #right>
      <van-button square type="danger" text="删除" class="delete-btn" @click="onDelete" />
    </template>
  </van-swipe-cell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatTime } from '@/utils/date'
import type { MealRecord, MealType } from '@/types'

const props = defineProps<{
  meal: MealRecord
}>()

const emit = defineEmits<{
  (e: 'delete', id: string): void
  (e: 'click'): void
}>()

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
}

const MEAL_TAG_TYPES: Record<MealType, string> = {
  breakfast: 'primary',
  lunch: 'success',
  dinner: 'warning',
  snack: 'default',
}

const mealLabel = computed(() => MEAL_LABELS[props.meal.meal_type])
const mealTagType = computed(() => MEAL_TAG_TYPES[props.meal.meal_type] as any)
const timeStr = computed(() => formatTime(props.meal.meal_time))

const displayFoods = computed(() => {
  return props.meal.food_items.slice(0, 3).map((f) => f.name)
})

const moreCount = computed(() => {
  return Math.max(0, props.meal.food_items.length - 3)
})

const scoreClass = computed(() => {
  const s = props.meal.health_score ?? 0
  if (s >= 80) return 'score-good'
  if (s >= 60) return 'score-ok'
  return 'score-bad'
})

function onDelete() {
  emit('delete', props.meal.id)
}
</script>

<style scoped>
.meal-card {
  background: white;
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 10px;
}

.meal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.meal-time {
  font-size: 14px;
  color: var(--color-text-secondary, #666);
}

.meal-body {
  display: flex;
  gap: 12px;
  align-items: center;
}

.meal-thumb {
  width: 56px;
  height: 56px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.meal-info {
  flex: 1;
  min-width: 0;
}

.food-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.food-name {
  font-size: 15px;
  color: var(--color-text, #1a1a1a);
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 4px;
}

.food-more {
  font-size: 13px;
  color: var(--color-text-secondary, #666);
  background: #f0f0f0;
  padding: 2px 8px;
  border-radius: 4px;
}

.meal-summary {
  display: flex;
  gap: 12px;
  align-items: center;
}

.calories {
  font-size: 16px;
  font-weight: 600;
  color: #07c160;
}

.score {
  font-size: 14px;
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 500;
}

.score-good {
  background: #f0f9f0;
  color: #07c160;
}

.score-ok {
  background: #fffbe6;
  color: #ff9800;
}

.score-bad {
  background: #fff0f0;
  color: #ee0a24;
}

.delete-btn {
  height: 100%;
}
</style>
