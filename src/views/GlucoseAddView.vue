<template>
  <div class="glucose-add-page">
    <van-nav-bar
      title="记录血糖"
      left-arrow
      @click-left="router.back()"
      fixed
      placeholder
    />

    <div class="page-body">
      <GlucoseInput :on-submit="handleSubmit" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useGlucoseStore } from '@/stores/glucose.store'
import { useAuthStore } from '@/stores/auth.store'
import GlucoseInput from '@/components/glucose/GlucoseInput.vue'
import type { GlucoseRecord } from '@/types'

const router = useRouter()
const glucoseStore = useGlucoseStore()
const authStore = useAuthStore()

async function handleSubmit(formData: {
  value: number
  period: import('@/types').GlucosePeriod
  meal_type?: import('@/types').MealType
  note?: string
}): Promise<GlucoseRecord> {
  try {
    const record = await glucoseStore.addRecord({
      member_id: authStore.viewingMemberId,
      value: formData.value,
      period: formData.period,
      meal_type: formData.meal_type,
      note: formData.note,
      recorded_at: new Date().toISOString(),
    })

    showToast({
      message: record.is_abnormal
        ? '⚠️ 血糖异常，请注意健康'
        : '✅ 记录成功',
      type: record.is_abnormal ? 'fail' : 'success',
      duration: 2000,
    })

    // 延迟一下再返回，让用户看到提示
    setTimeout(() => {
      router.back()
    }, 800)

    return record
  } catch (err) {
    showToast({ message: '保存失败，请重试', type: 'fail' })
    throw err
  }
}
</script>

<style scoped>
.glucose-add-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding: 12px 0;
}
</style>
