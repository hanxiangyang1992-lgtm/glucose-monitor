import type { FoodItem } from '@/types'
import type { FoodDatabaseEntry } from '@/db'

/**
 * 计算一组食物的总营养（考虑份量）
 * 营养值为每100g含量，需按 portion/100 换算实际摄入
 */
export function calculateTotalNutrition(items: FoodItem[]): {
  total_calories: number
  total_carbs: number
  total_protein: number
  total_fat: number
} {
  let total_calories = 0
  let total_carbs = 0
  let total_protein = 0
  let total_fat = 0

  for (const item of items) {
    const ratio = item.portion / 100
    total_calories += item.calories * ratio
    total_carbs += item.carbs * ratio
    total_protein += item.protein * ratio
    total_fat += item.fat * ratio
  }

  return {
    total_calories: Math.round(total_calories * 10) / 10,
    total_carbs: Math.round(total_carbs * 10) / 10,
    total_protein: Math.round(total_protein * 10) / 10,
    total_fat: Math.round(total_fat * 10) / 10,
  }
}

/**
 * 根据食物数据库条目 + 份量生成 FoodItem
 */
export function createFoodItemFromDatabase(
  entry: FoodDatabaseEntry,
  portion: number,
  mealId: string,
): FoodItem {
  return {
    id: generateId(),
    meal_id: mealId,
    name: entry.name,
    food_id: entry.food_id,
    portion,
    calories: entry.calories,
    carbs: entry.carbs,
    protein: entry.protein,
    fat: entry.fat,
    fiber: entry.fiber,
    gi_value: entry.gi_value,
    source: 'database',
  }
}

/**
 * 评估餐食健康评分（0-100）
 * 评分维度：碳水占比、脂肪占比、GI值、总热量、纤维含量
 */
export function assessMealHealth(items: FoodItem[]): {
  score: number
  advice: string
  riskLevel: 'low' | 'medium' | 'high'
  details: string[]
} {
  if (items.length === 0) {
    return { score: 100, advice: '未记录具体食物', riskLevel: 'low', details: [] }
  }

  const nutrition = calculateTotalNutrition(items)
  const details: string[] = []
  let score = 100

  // 总热量过高扣分
  const totalCal = nutrition.total_calories
  if (totalCal > 1200) { score -= 20; details.push('总热量过高，单餐建议不超过1200kcal') }
  else if (totalCal > 800) { score -= 10; details.push('热量略高，可适当减少') }

  // 碳水占比评估
  const carbCal = nutrition.total_carbs * 4
  const carbRatio = totalCal > 0 ? carbCal / totalCal : 0
  if (carbRatio > 0.65) { score -= 15; details.push('碳水占比过高 (>65%)，需搭配更多蛋白质和蔬菜') }
  else if (carbRatio > 0.50) { score -= 5; details.push('碳水占比偏高，可适量增加蛋白质') }
  else if (carbRatio < 0.30 && totalCal > 100) { score -= 3; details.push('碳水偏低，适当补充主食') }

  // 脂肪占比评估
  const fatCal = nutrition.total_fat * 9
  const fatRatio = totalCal > 0 ? fatCal / totalCal : 0
  if (fatRatio > 0.40) { score -= 15; details.push('脂肪占比过高 (>40%)，减少油炸和高脂食物') }
  else if (fatRatio > 0.30) { score -= 8; details.push('脂肪占比偏高，注意控油') }

  // GI值评估
  const highGIFoods = items.filter(f => (f.gi_value ?? 0) >= 70 && f.carbs > 0)
  if (highGIFoods.length >= 3) { score -= 20; details.push(`含${highGIFoods.length}种高GI食物：${highGIFoods.map(f => f.name).join('、')}`) }
  else if (highGIFoods.length >= 2) { score -= 12; details.push(`含${highGIFoods.length}种高GI食物，建议搭配低GI食物`) }
  else if (highGIFoods.length === 1) { score -= 5; details.push(`含高GI食物「${highGIFoods[0].name}」，适量食用`) }

  // 纤维评估
  const totalFiber = items.reduce((sum, f) => sum + (f.fiber ?? 0) * f.portion / 100, 0)
  if (totalFiber < 3) { score -= 5; details.push('膳食纤维不足，建议增加蔬菜摄入') }

  // 蛋白质评估
  if (nutrition.total_protein < 10 && totalCal > 200) { score -= 8; details.push('蛋白质不足，建议搭配瘦肉/豆制品/蛋奶') }

  // 兜底
  score = Math.max(0, Math.min(100, Math.round(score)))

  // 风险等级
  let riskLevel: 'low' | 'medium' | 'high'
  if (score >= 80) riskLevel = 'low'
  else if (score >= 60) riskLevel = 'medium'
  else riskLevel = 'high'

  // 生成建议
  const advice = generateDietAdvice(score, carbRatio, fatRatio, highGIFoods, riskLevel)

  return { score, advice, riskLevel, details }
}

/**
 * 生成饮食建议文案
 */
function generateDietAdvice(
  score: number,
  _carbRatio: number,
  _fatRatio: number,
  highGIFoods: FoodItem[],
  riskLevel: string,
): string {
  if (score >= 85) return '饮食结构合理，营养均衡，继续保持！'
  if (score >= 70) {
    const tips: string[] = []
    if (highGIFoods.length > 0) tips.push('注意控制高GI食物份量')
    tips.push('可适当增加蔬菜比例')
    return tips.join('；') + '。'
  }
  if (score >= 50) {
    return '建议减少米饭/面食等精制碳水，替换为杂粮或薯类；增加蔬菜和优质蛋白，控制油盐摄入。'
  }
  if (riskLevel === 'high') {
    return '该餐碳水化合物或脂肪过高，容易导致血糖大幅波动。强烈建议：替换为低GI主食、增加蔬菜比例、选择清蒸/水煮等低脂烹饪方式。'
  }
  return '请注意饮食结构，建议咨询医生或营养师。'
}

/**
 * 生成 UUID v4
 */
export function generateId(): string {
  return crypto.randomUUID()
}
