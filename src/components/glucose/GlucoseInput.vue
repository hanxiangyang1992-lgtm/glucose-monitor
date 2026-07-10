<template>
  <div class="glucose-input-form">
    <!-- 血糖值输入 -->
    <div class="form-section">
      <div class="section-label">血糖值 (mmol/L)</div>
      <div class="value-input-row">
        <van-button
          round
          size="large"
          class="step-btn"
          :disabled="glucoseValue <= 1.0"
          @click="decreaseValue"
        >
          −
        </van-button>
        <div class="value-display" :class="{ abnormal: isAbnormal }">
          {{ glucoseValue.toFixed(1) }}
          <span class="value-unit">mmol/L</span>
        </div>
        <van-button
          round
          size="large"
          class="step-btn"
          :disabled="glucoseValue >= 33.3"
          @click="increaseValue"
        >
          +
        </van-button>
      </div>
      <div v-if="isAbnormal" class="abnormal-hint">
        ⚠️ 血糖值{{ glucoseValue > rangeMax ? '偏高' : '偏低' }}，建议咨询医生
      </div>
    </div>

    <!-- 测量时段选择 -->
    <div class="form-section">
      <div class="section-label">测量时段</div>
      <van-radio-group v-model="selectedPeriod" class="period-radio-group">
        <van-cell-group inset :border="false">
          <van-cell
            v-for="item in periodOptions"
            :key="item.value"
            clickable
            @click="selectedPeriod = item.value"
            class="period-cell"
          >
            <template #title>
              <span class="period-label">{{ item.label }}</span>
              <span class="period-range">({{ item.rangeText }})</span>
            </template>
            <template #right-icon>
              <van-radio :name="item.value" />
            </template>
          </van-cell>
        </van-cell-group>
      </van-radio-group>
    </div>

    <!-- 关联餐次（餐后时段显示） -->
    <div v-if="showMealPicker" class="form-section">
      <div class="section-label">关联餐次（可选）</div>
      <van-field
        v-model="mealTypeLabel"
        is-link
        readonly
        label="餐次"
        placeholder="请选择关联餐次"
        @click="showMealPickerVisible = true"
      />
      <van-popup v-model:show="showMealPickerVisible" position="bottom" round>
        <van-picker
          :columns="mealTypeOptions"
          @confirm="onMealConfirm"
          @cancel="showMealPickerVisible = false"
        />
      </van-popup>
    </div>

    <!-- 备注 -->
    <div class="form-section">
      <div class="section-label">备注（可选）</div>
      <van-field
        v-model="note"
        type="textarea"
        placeholder="如：感觉头晕"
        :rows="2"
        autosize
        maxlength="100"
        show-word-limit
      />
    </div>

    <!-- 提交按钮 -->
    <div class="form-action">
      <van-button
        type="primary"
        block
        round
        size="large"
        class="submit-btn"
        :loading="isSubmitting"
        :disabled="!canSubmit"
        @click="handleSubmit"
      >
        保存记录
      </van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { GlucosePeriod, GlucoseRecord, MealType } from '@/types'
import { GLUCOSE_RANGES } from '@/types'
import { showToast } from 'vant'

const props = defineProps<{
  onSubmit?: (data: {
    value: number
    period: GlucosePeriod
    meal_type?: MealType
    note?: string
  }) => Promise<GlucoseRecord>
}>()

// 表单数据
const glucoseValue = ref(5.0)
const selectedPeriod = ref<GlucosePeriod>('fasting')
const mealType = ref<MealType | undefined>(undefined)
const note = ref('')
const isSubmitting = ref(false)

// 时段选项
const periodOptions = [
  { value: 'fasting' as GlucosePeriod, label: '空腹', rangeText: '3.9-6.1' },
  { value: 'before_meal' as GlucosePeriod, label: '餐前', rangeText: '3.9-6.1' },
  { value: 'after_1h' as GlucosePeriod, label: '餐后1小时', rangeText: '3.9-11.1' },
  { value: 'after_2h' as GlucosePeriod, label: '餐后2小时', rangeText: '3.9-7.8' },
  { value: 'bedtime' as GlucosePeriod, label: '睡前', rangeText: '3.9-7.0' },
]

// 餐次选项
const mealTypeOptions = [
  { text: '早餐', value: 'breakfast' as MealType },
  { text: '午餐', value: 'lunch' as MealType },
  { text: '晚餐', value: 'dinner' as MealType },
]

const showMealPickerVisible = ref(false)

// 当前时段参考范围
const currentRange = computed(() => GLUCOSE_RANGES[selectedPeriod.value])
const rangeMin = computed(() => currentRange.value.min)
const rangeMax = computed(() => currentRange.value.max)

// 是否异常
const isAbnormal = computed(() => {
  return glucoseValue.value < rangeMin.value || glucoseValue.value > rangeMax.value
})

// 是否显示餐后选择
const showMealPicker = computed(() => {
  return selectedPeriod.value === 'after_1h' || selectedPeriod.value === 'after_2h'
})

// 餐次显示文本
const mealTypeLabel = computed(() => {
  const found = mealTypeOptions.find(o => o.value === mealType.value)
  return found ? found.text : ''
})

// 是否可提交
const canSubmit = computed(() => {
  return selectedPeriod.value && glucoseValue.value >= 1.0 && glucoseValue.value <= 33.3
})

function increaseValue() {
  if (glucoseValue.value < 33.3) {
    glucoseValue.value = Math.round((glucoseValue.value + 0.1) * 10) / 10
  }
}

function decreaseValue() {
  if (glucoseValue.value > 1.0) {
    glucoseValue.value = Math.round((glucoseValue.value - 0.1) * 10) / 10
  }
}

function onMealConfirm({ selectedOptions }: { selectedOptions: any[] }) {
  if (selectedOptions[0]) {
    mealType.value = selectedOptions[0].value
  }
  showMealPickerVisible.value = false
}

async function handleSubmit() {
  if (!canSubmit.value) return

  isSubmitting.value = true
  try {
    const submitFn = props.onSubmit
    if (!submitFn) return

    const record = await submitFn({
      value: glucoseValue.value,
      period: selectedPeriod.value,
      meal_type: showMealPicker.value ? mealType.value : undefined,
      note: note.value || undefined,
    })

    if (record) {
      glucoseValue.value = 5.0
      note.value = ''
      mealType.value = undefined

      if (record.is_abnormal) {
        const range = GLUCOSE_RANGES[record.period]
        const direction = record.value > range.max ? '偏高' : '偏低'
        showToast({
          message: `⚠️ 血糖值${direction}，建议咨询医生`,
          type: 'fail',
          duration: 3000,
        })
      }
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style scoped>
.glucose-input-form {
  padding: 0 0 24px;
}

.form-section {
  margin-bottom: 20px;
}

.section-label {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  padding: 0 16px 10px;
}

.value-input-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 16px;
}

.step-btn {
  width: 56px;
  height: 56px;
  font-size: 28px;
  font-weight: bold;
  min-width: 56px;
  padding: 0;
}

.value-display {
  text-align: center;
  min-width: 140px;
}

.value-display .value-unit {
  display: block;
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}

.value-display {
  font-size: 52px;
  font-weight: bold;
  color: #07c160;
  line-height: 1;
}

.value-display.abnormal {
  color: #ee0a24;
}

.abnormal-hint {
  text-align: center;
  color: #ee0a24;
  font-size: 15px;
  padding: 8px 16px;
  background: #fff8f8;
  border-radius: 8px;
  margin: 0 16px;
}

.period-radio-group :deep(.van-cell) {
  padding: 14px 16px;
}

.period-cell {
  padding: 14px 16px !important;
}

.period-label {
  font-size: 16px;
  color: #333;
}

.period-range {
  font-size: 13px;
  color: #999;
  margin-left: 6px;
}

.form-action {
  padding: 16px;
  margin-top: 12px;
}

.submit-btn {
  height: 56px;
  font-size: 18px;
  font-weight: bold;
  background: #07c160;
  border-color: #07c160;
}

.submit-btn:active {
  background: #059a4a;
  border-color: #059a4a;
}
</style>
