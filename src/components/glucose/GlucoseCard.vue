<template>
  <van-swipe-cell class="glucose-swipe-cell">
    <van-cell :border="false" class="glucose-card">
      <div class="glucose-card-content">
        <div class="glucose-value-row">
          <div
            class="glucose-value"
            :class="{
              high: record.value > range.max,
              low: record.value < range.min,
              normal: !record.is_abnormal,
            }"
          >
            {{ record.value.toFixed(1) }}
            <span class="unit">mmol/L</span>
          </div>
          <van-tag
            :type="record.is_abnormal ? 'danger' : 'success'"
            size="large"
            class="period-tag"
          >
            {{ periodLabel }}
          </van-tag>
        </div>

        <div class="glucose-info">
          <span class="time">{{ formatTime(record.recorded_at) }}</span>
          <span v-if="record.meal_type" class="meal-label">· {{ mealLabel }}</span>
        </div>

        <div v-if="record.note" class="glucose-note">
          💬 {{ record.note }}
        </div>

        <div class="glucose-range">
          参考范围：{{ range.min }} – {{ range.max }} mmol/L
        </div>
      </div>
    </van-cell>

    <!-- 左滑删除 -->
    <template #right>
      <van-button
        square
        type="danger"
        text="删除"
        class="delete-btn"
        @click="handleDelete"
      />
    </template>
  </van-swipe-cell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GlucoseRecord } from '@/types'
import { GLUCOSE_RANGES } from '@/types'
import { formatTime } from '@/utils/date'
import { showConfirmDialog } from 'vant'

const props = defineProps<{
  record: GlucoseRecord
}>()

const emit = defineEmits<{
  delete: [id: string]
}>()

const range = computed(() => GLUCOSE_RANGES[props.record.period])

const periodLabel = computed(() => GLUCOSE_RANGES[props.record.period]?.label ?? props.record.period)

const mealLabelMap: Record<string, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
}
const mealLabel = computed(() =>
  props.record.meal_type ? mealLabelMap[props.record.meal_type] ?? '' : ''
)

async function handleDelete() {
  try {
    await showConfirmDialog({
      title: '确认删除',
      message: '确定删除这条血糖记录吗？',
    })
    emit('delete', props.record.id)
  } catch {
    // 用户取消
  }
}
</script>

<style scoped>
.glucose-swipe-cell {
  margin-bottom: 8px;
}

.glucose-card {
  background: #fff;
  border-radius: 12px;
  margin: 0 12px;
  padding: 0;
}

.glucose-card :deep(.van-cell__value) {
  width: 100%;
}

.glucose-card-content {
  padding: 14px 16px;
}

.glucose-value-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.glucose-value {
  font-size: 32px;
  font-weight: bold;
  line-height: 1;
}

.glucose-value.normal {
  color: #07c160;
}

.glucose-value.high {
  color: #ee0a24;
}

.glucose-value.low {
  color: #1989fa;
}

.unit {
  font-size: 13px;
  font-weight: normal;
  color: #999;
  margin-left: 4px;
}

.period-tag {
  flex-shrink: 0;
}

.glucose-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #999;
  margin-bottom: 6px;
}

.meal-label {
  color: #aaa;
}

.glucose-note {
  font-size: 14px;
  color: #666;
  background: #f7f8fa;
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 6px;
}

.glucose-range {
  font-size: 12px;
  color: #bbb;
}

.delete-btn {
  height: 100%;
  border-radius: 0 12px 12px 0;
}
</style>
