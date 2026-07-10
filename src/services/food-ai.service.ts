import { db } from '@/db'
import type { ApiQuota } from '@/types'

const BAIDU_DISH_URL = 'https://aip.baidubce.com/rest/2.0/image-classify/v2/dish'
const BAIDU_TOKEN_URL = 'https://aip.baidubce.com/oauth/2.0/token'
const DAILY_LIMIT = 10
const TOTAL_LIMIT = 3000
const API_NAME = 'baidu_food_ai'

export interface FoodRecognitionResult {
  foods: Array<{
    name: string
    calorie: number
    confidence: number
    nutrition?: {
      carbs?: number
      protein?: number
      fat?: number
    }
  }>
  source: 'ai' | 'fallback'
  error?: string
}

export const foodAIService = {
  /**
   * 识别食物图片
   */
  async recognize(imageFile: File): Promise<FoodRecognitionResult> {
    try {
      // 1. 检查额度
      const canUse = await foodAIService.canUseAI()
      if (!canUse) {
        return { foods: [], source: 'fallback', error: '今日识别次数已用完，请手动添加' }
      }

      // 2. 获取 access_token
      const token = await foodAIService.getAccessToken()
      if (!token) {
        return { foods: [], source: 'fallback', error: '无法连接AI服务，请手动添加' }
      }

      // 3. 图片转 base64
      const base64 = await fileToBase64(imageFile)

      // 4. 调用百度 AI API
      const formData = new URLSearchParams()
      formData.append('access_token', token)
      formData.append('image', base64)
      formData.append('top_num', '5')

      const response = await fetch(`${BAIDU_DISH_URL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      })

      if (!response.ok) {
        throw new Error(`API请求失败: ${response.status}`)
      }

      const data = await response.json()

      if (data.error_code) {
        throw new Error(`API错误: ${data.error_msg}`)
      }

      // 5. 解析结果
      const results = data.result || []
      const foods = results
        .filter((item: any) => item.confidence >= 0.5)
        .map((item: any) => ({
          name: item.name,
          calorie: item.calorie ? parseFloat(item.calorie) : 0,
          confidence: item.confidence,
        }))

      // 6. 更新额度计数
      await updateQuota()

      return { foods, source: 'ai' }
    } catch (error: any) {
      console.error('[food-ai] 识别失败:', error)
      return {
        foods: [],
        source: 'fallback',
        error: error.message || '识别失败，请手动添加',
      }
    }
  },

  /**
   * 检查是否可以使用 AI 识别
   */
  async canUseAI(): Promise<boolean> {
    const quota = await foodAIService.getQuota()
    if (!quota) return true

    const today = new Date().toISOString().slice(0, 10)
    if (quota.last_reset_date !== today) {
      // 新的一天，日限额重置
      return quota.total_used < TOTAL_LIMIT
    }

    return quota.daily_used < DAILY_LIMIT && quota.total_used < TOTAL_LIMIT
  },

  /**
   * 获取额度信息
   */
  async getQuota(): Promise<ApiQuota | null> {
    try {
      return (await db.apiQuota.get(API_NAME)) || null
    } catch {
      return null
    }
  },

  /**
   * 获取百度 AI access_token（缓存30天）
   */
  async getAccessToken(): Promise<string | null> {
    try {
      const meta = await db.dbMeta.get('baidu_access_token')
      if (meta) {
        const expiresAt = new Date(meta.updated_at)
        expiresAt.setDate(expiresAt.getDate() + 30)
        if (expiresAt > new Date()) {
          return meta.value
        }
      }

      // 从环境变量获取 API Key
      const apiKey = import.meta.env.VITE_BAIDU_API_KEY
      const secretKey = import.meta.env.VITE_BAIDU_SECRET_KEY

      if (!apiKey || !secretKey) {
        console.warn('[food-ai] 未配置百度 AI API Key')
        return null
      }

      const params = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: apiKey,
        client_secret: secretKey,
      })

      const response = await fetch(`${BAIDU_TOKEN_URL}?${params.toString()}`, {
        method: 'POST',
      })

      if (!response.ok) return null

      const data = await response.json()
      if (!data.access_token) return null

      // 缓存 token
      await db.dbMeta.put({
        key: 'baidu_access_token',
        value: data.access_token,
        updated_at: new Date().toISOString(),
      })

      return data.access_token
    } catch (error) {
      console.error('[food-ai] 获取token失败:', error)
      return null
    }
  },
}

/** 文件转 base64（去除 data URI 前缀） */
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      const base64 = result.split(',')[1] || result
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/** 更新额度计数 */
async function updateQuota(): Promise<void> {
  const today = new Date().toISOString().slice(0, 10)
  const existing = await db.apiQuota.get(API_NAME)

  if (existing) {
    if (existing.last_reset_date !== today) {
      // 新的一天
      await db.apiQuota.put({
        api_name: API_NAME,
        daily_used: 1,
        total_used: existing.total_used + 1,
        last_reset_date: today,
        daily_limit: DAILY_LIMIT,
      })
    } else {
      await db.apiQuota.put({
        ...existing,
        daily_used: existing.daily_used + 1,
        total_used: existing.total_used + 1,
      })
    }
  } else {
    await db.apiQuota.put({
      api_name: API_NAME,
      daily_used: 1,
      total_used: 1,
      last_reset_date: today,
      daily_limit: DAILY_LIMIT,
    })
  }
}
