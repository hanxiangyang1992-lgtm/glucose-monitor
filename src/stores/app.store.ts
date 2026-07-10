import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAppStore = defineStore('app', () => {
  const isLoading = ref(false)
  const isOnline = ref(navigator.onLine)
  const toastMessage = ref('')
  const showToast = ref(false)

  let toastTimer: ReturnType<typeof setTimeout> | null = null

  function setLoading(val: boolean) {
    isLoading.value = val
  }

  /** 显示 Toast 消息，duration 默认 2000ms */
  function showMessage(msg: string, duration = 2000) {
    toastMessage.value = msg
    showToast.value = true

    if (toastTimer) {
      clearTimeout(toastTimer)
    }
    toastTimer = setTimeout(() => {
      showToast.value = false
      toastTimer = null
    }, duration)
  }

  /** 监听网络状态变化 */
  function initNetworkListener() {
    window.addEventListener('online', () => {
      isOnline.value = true
      showMessage('网络已恢复连接')
    })
    window.addEventListener('offline', () => {
      isOnline.value = false
      showMessage('当前处于离线模式，数据将保存在本地')
    })
  }

  return {
    isLoading,
    isOnline,
    toastMessage,
    showToast,
    setLoading,
    showMessage,
    initNetworkListener,
  }
})
