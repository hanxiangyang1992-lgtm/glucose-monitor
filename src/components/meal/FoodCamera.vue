<template>
  <div class="food-camera">
    <!-- 拍照按钮 -->
    <div v-if="!capturedImage" class="camera-area">
      <div class="camera-btn" @click="onCapture">
        <svg class="camera-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <span class="camera-text">拍照</span>
      </div>
      <p class="camera-hint">拍下餐食照片，AI自动识别食物</p>
    </div>

    <!-- 处理中 -->
    <div v-if="isCapturing" class="loading-area">
      <van-loading type="spinner" size="36px" color="#07c160">处理图片中...</van-loading>
    </div>

    <!-- 预览照片 + 识别结果 -->
    <div v-if="capturedImage && !isCapturing" class="preview-area">
      <img :src="capturedImage" class="preview-img" alt="餐食照片" />

      <!-- AI 识别中 -->
      <div v-if="isRecognizing" class="recognizing-box">
        <van-loading size="20px" color="#07c160" />
        <span class="recognizing-text">AI 正在识别食物...</span>
      </div>

      <!-- 识别结果 -->
      <div v-else-if="recognizedFoods.length > 0" class="recognized-section">
        <div class="section-label">
          🤖 AI 识别到 {{ recognizedFoods.length }} 种食物
          <span class="ai-badge">AI</span>
        </div>
        <div class="food-chips">
          <span
            v-for="(food, idx) in recognizedFoods"
            :key="idx"
            class="food-chip"
            :class="{ selected: food.confirmed !== false }"
            @click="toggleFood(idx)"
          >
            <span class="food-chip-name">{{ food.name }}</span>
            <span class="food-chip-cal">{{ food.calorie }}kcal</span>
            <span v-if="food.confirmed !== false" class="food-chip-check">✓</span>
          </span>
        </div>
        <p class="food-chip-hint">点击取消不需要的食物</p>
      </div>

      <!-- 未识别到 / AI 未配置 -->
      <div v-else-if="recognizeError" class="recognize-fail">
        <p>{{ recognizeError }}</p>
        <p class="recognize-fail-hint">可切换到「搜索食物」标签手动添加</p>
      </div>

      <div class="action-btns">
        <van-button plain type="default" @click="onRecapture">重新拍照</van-button>
        <van-button type="primary" @click="onConfirm">
          {{ recognizedFoods.length > 0 ? `添加 ${confirmedCount} 种食物` : '确认使用' }}
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useCamera } from '@/composables/useCamera'
import { foodAIService } from '@/services/food-ai.service'
import type { FoodRecognitionResult } from '@/services/food-ai.service'
import type { Food } from '@/types'

const emit = defineEmits<{
  (e: 'photo-taken', file: File | null, thumbnail: string | null): void
  (e: 'foods-recognized', foods: Food[]): void
}>()

const { isCapturing, capturedImage, compressedFile, captureImage, generateThumbnail, clearCapture } = useCamera()

const isRecognizing = ref(false)
const recognizedFoods = ref<Array<FoodRecognitionResult['foods'][0] & { confirmed?: boolean }>>([])
const recognizeError = ref('')

const confirmedCount = computed(() => recognizedFoods.value.filter(f => f.confirmed !== false).length)

function toggleFood(idx: number) {
  const food = recognizedFoods.value[idx]
  if (food) {
    food.confirmed = food.confirmed === false ? true : false
  }
}

async function onCapture() {
  const file = await captureImage()
  if (!file) return

  // 通知父组件照片已拍
  const thumbnail = await generateThumbnail(file)
  emit('photo-taken', file, thumbnail)

  // 开始 AI 识别
  isRecognizing.value = true
  recognizeError.value = ''
  recognizedFoods.value = []

  try {
    const result = await foodAIService.recognize(file)
    if (result.source === 'ai' && result.foods.length > 0) {
      recognizedFoods.value = result.foods.map(f => ({ ...f, confirmed: true }))
    } else if (result.error) {
      recognizeError.value = result.error
    } else {
      recognizeError.value = '未识别到食物，请手动搜索添加'
    }
  } catch (err: any) {
    recognizeError.value = '识别失败，请手动搜索添加'
  } finally {
    isRecognizing.value = false
  }
}

function onRecapture() {
  clearCapture()
  recognizedFoods.value = []
  recognizeError.value = ''
  emit('photo-taken', null, null)
}

function onConfirm() {
  // 发送确认的食物到父组件
  if (recognizedFoods.value.length > 0) {
    const confirmed = recognizedFoods.value
      .filter(f => f.confirmed !== false)
      .map(f => ({
        name: f.name,
        calories: f.calorie || 0,
        carbs: 0,
        protein: 0,
        fat: 0,
      } as unknown as Food))
    if (confirmed.length > 0) {
      emit('foods-recognized', confirmed as Food[])
    }
  }
}

defineExpose({ clearCapture })
</script>

<style scoped>
.food-camera {
  padding: 16px 0;
}

.camera-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 0;
}

.camera-btn {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: #07c160;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s;
  margin-bottom: 12px;
}

.camera-btn:active {
  transform: scale(0.95);
}

.camera-icon {
  width: 32px;
  height: 32px;
  color: white;
}

.camera-text {
  display: none;
}

.camera-hint {
  font-size: 14px;
  color: var(--color-text-secondary, #666);
}

.loading-area {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}

.preview-area {
  text-align: center;
}

.preview-img {
  width: 100%;
  max-height: 200px;
  object-fit: cover;
  border-radius: 12px;
  margin-bottom: 12px;
}

.action-btns {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 16px;
}

.action-btns .van-button {
  min-width: 120px;
}

/* AI 识别结果 */
.recognizing-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px 0;
}

.recognizing-text {
  font-size: 14px;
  color: #07c160;
}

.recognized-section {
  margin: 12px 0;
}

.section-label {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ai-badge {
  display: inline-block;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.5px;
}

.food-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.food-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: #f0f0f0;
  border-radius: 20px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.food-chip.selected {
  background: #e8f7ee;
  border-color: #07c160;
}

.food-chip-name {
  font-weight: 500;
  color: #333;
}

.food-chip-cal {
  font-size: 11px;
  color: #999;
}

.food-chip-check {
  font-size: 11px;
  color: #07c160;
  font-weight: 700;
}

.food-chip-hint {
  font-size: 11px;
  color: #bbb;
  margin-top: 8px;
  text-align: center;
}

.recognize-fail {
  text-align: center;
  padding: 16px 0;
  color: #ee0a24;
  font-size: 14px;
}

.recognize-fail-hint {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}
</style>
