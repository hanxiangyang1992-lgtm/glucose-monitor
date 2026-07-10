<template>
  <div class="nutrition-badge">
    <div class="badge-item" :class="{ 'badge-warn': calories > calorieLimit }">
      <span class="badge-label">热量</span>
      <span class="badge-value">{{ calories }}<small>kcal</small></span>
    </div>
    <div class="badge-item">
      <span class="badge-label">碳水</span>
      <span class="badge-value">{{ carbs }}<small>g</small></span>
    </div>
    <div class="badge-item">
      <span class="badge-label">蛋白质</span>
      <span class="badge-value">{{ protein }}<small>g</small></span>
    </div>
    <div class="badge-item">
      <span class="badge-label">脂肪</span>
      <span class="badge-value">{{ fat }}<small>g</small></span>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  calories: number
  carbs: number
  protein: number
  fat: number
  calorieLimit?: number
}>()
</script>

<style scoped>
.nutrition-badge {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.badge-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: #f0f9f0;
  border-radius: 8px;
  padding: 6px 12px;
  min-width: 64px;
  flex: 1;
}

.badge-item.badge-warn {
  background: #fff0f0;
}

.badge-item.badge-warn .badge-value {
  color: #ee0a24;
}

.badge-label {
  font-size: 12px;
  color: var(--color-text-secondary, #666);
  margin-bottom: 2px;
}

.badge-value {
  font-size: 18px;
  font-weight: 600;
  color: #07c160;
}

.badge-value small {
  font-size: 11px;
  font-weight: normal;
  color: var(--color-text-secondary, #666);
  margin-left: 2px;
}
</style>
