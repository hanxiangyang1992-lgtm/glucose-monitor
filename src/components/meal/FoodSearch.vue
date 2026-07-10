<template>
  <div class="food-search">
    <!-- 搜索框 -->
    <van-search
      v-model="keyword"
      placeholder="搜索食物名称"
      shape="round"
      clearable
      @search="onSearch"
      @update:model-value="onSearch"
    />

    <!-- 分类浏览 Tabs -->
    <van-tabs v-model:active="activeTab" swipeable sticky type="card" @change="onTabChange">
      <van-tab v-for="cat in categories" :key="cat" :title="cat">
        <van-cell-group inset>
          <van-cell
            v-for="food in categoryFoods"
            :key="food.id"
            :title="food.name"
            :label="foodNutritionLabel(food)"
            is-link
            @click="showPortionDialog(food)"
          >
            <template #right-icon>
              <van-button size="small" type="primary" round icon="plus" @click.stop="showPortionDialog(food)" />
            </template>
          </van-cell>
        </van-cell-group>
      </van-tab>
    </van-tabs>

    <!-- 搜索结果（覆盖在tabs上面） -->
    <van-cell-group v-if="keyword && searchResults.length > 0" inset class="search-results">
      <van-cell
        v-for="food in searchResults"
        :key="food.id"
        :title="food.name"
        :label="foodNutritionLabel(food)"
        is-link
        @click="showPortionDialog(food)"
      >
        <template #right-icon>
          <van-button size="small" type="primary" round icon="plus" @click.stop="showPortionDialog(food)" />
        </template>
      </van-cell>
    </van-cell-group>

    <!-- 搜索无结果 -->
    <van-empty v-if="keyword && searchResults.length === 0 && !isSearching" description="未找到相关食物" />

    <!-- 份量输入弹窗 -->
    <van-dialog
      v-model:show="portionDialogVisible"
      title="设置份量"
      show-cancel-button
      :before-close="onPortionConfirm"
    >
      <div class="portion-dialog">
        <div v-if="selectedFood" class="food-info">
          <p class="food-name">{{ selectedFood.name }}</p>
          <p class="food-hint" v-if="selectedFood.portion_hint">建议：{{ selectedFood.portion_hint }}</p>
        </div>
        <van-field
          v-model.number="portionValue"
          type="number"
          label="份量(g)"
          placeholder="请输入克数"
        />
      </div>
    </van-dialog>

    <!-- 已选食物列表 -->
    <div v-if="selectedFoods.length > 0" class="selected-section">
      <div class="section-title">已选食物 ({{ selectedFoods.length }})</div>
      <van-cell-group inset>
        <van-cell
          v-for="(item, idx) in selectedFoods"
          :key="idx"
          :title="item.name"
          :label="`${item.portion}g · ${Math.round(item.calories * item.portion / 100)} kcal`"
        >
          <template #right-icon>
            <van-button size="small" type="danger" plain round icon="cross" @click="removeSelected(idx)" />
          </template>
        </van-cell>
      </van-cell-group>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { FoodDatabaseEntry } from '@/db'
import { useMealStore } from '@/stores/meal.store'

export interface SelectedFood {
  name: string
  food_id?: string
  portion: number
  calories: number
  carbs: number
  protein: number
  fat: number
  fiber?: number
  gi_value?: number
  source: 'database'
}

const emit = defineEmits<{
  (e: 'update:selected', foods: SelectedFood[]): void
}>()

const mealStore = useMealStore()

const keyword = ref('')
const isSearching = ref(false)
const searchResults = ref<FoodDatabaseEntry[]>([])
const categories = ref<string[]>([])
const activeTab = ref(0)
const categoryFoods = ref<FoodDatabaseEntry[]>([])
const selectedFoods = ref<SelectedFood[]>([])

// 弹窗
const portionDialogVisible = ref(false)
const selectedFood = ref<FoodDatabaseEntry | null>(null)
const portionValue = ref<number>(100)

onMounted(async () => {
  await mealStore.loadFoodCategories()
  categories.value = mealStore.foodCategories
  if (categories.value.length > 0) {
    await loadCategoryFoods(categories.value[0])
  }
})

async function onSearch() {
  if (!keyword.value.trim()) {
    searchResults.value = []
    return
  }
  isSearching.value = true
  await mealStore.searchFoodDatabase(keyword.value)
  searchResults.value = mealStore.foodSearchResults
  isSearching.value = false
}

async function onTabChange(index: number | string) {
  const cat = categories.value[index as number]
  if (cat) {
    await loadCategoryFoods(cat)
  }
}

async function loadCategoryFoods(category: string) {
  categoryFoods.value = await mealStore.getFoodsByCategory(category)
}

function showPortionDialog(food: FoodDatabaseEntry) {
  selectedFood.value = food
  // 从 portion_hint 中提取默认份量
  const match = food.portion_hint?.match(/(\d+)/g)
  portionValue.value = match ? parseInt(match[match.length - 1]) : 100
  portionDialogVisible.value = true
}

function onPortionConfirm(action: string) {
  if (action === 'confirm' && selectedFood.value) {
    const portion = portionValue.value || 100
    const food = selectedFood.value
    const item: SelectedFood = {
      name: food.name,
      food_id: food.food_id,
      portion,
      calories: food.calories,
      carbs: food.carbs,
      protein: food.protein,
      fat: food.fat,
      fiber: food.fiber,
      gi_value: food.gi_value,
      source: 'database',
    }
    selectedFoods.value.push(item)
    emit('update:selected', [...selectedFoods.value])
  }
  return true
}

function removeSelected(idx: number) {
  selectedFoods.value.splice(idx, 1)
  emit('update:selected', [...selectedFoods.value])
}

function foodNutritionLabel(food: FoodDatabaseEntry): string {
  return `${food.calories}kcal · 碳水${food.carbs}g · 蛋白质${food.protein}g · 脂肪${food.fat}g / 100g`
}

/** 清空已选 */
function clearSelected() {
  selectedFoods.value = []
  emit('update:selected', [])
}

defineExpose({ clearSelected, selectedFoods })
</script>

<style scoped>
.food-search {
  padding-bottom: 16px;
}

.search-results {
  margin: 8px 0;
}

.portion-dialog {
  padding: 16px 24px;
}

.portion-dialog .food-name {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.portion-dialog .food-hint {
  font-size: 13px;
  color: var(--color-text-secondary, #666);
  margin-bottom: 8px;
}

.selected-section {
  margin-top: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  padding: 8px 16px;
  color: var(--color-text, #1a1a1a);
}
</style>
