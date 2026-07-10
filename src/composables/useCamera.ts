import { ref } from 'vue'
import imageCompression from 'browser-image-compression'

export function useCamera() {
  const isCapturing = ref(false)
  const capturedImage = ref<string | null>(null)
  const compressedFile = ref<File | null>(null)

  /**
   * 打开相机/选择图片
   * 创建隐藏的 input[type=file]，选择后压缩图片
   */
  async function captureImage(): Promise<File | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.capture = 'environment'
      input.style.display = 'none'

      input.onchange = async () => {
        const file = input.files?.[0]
        if (!file) {
          resolve(null)
          return
        }

        isCapturing.value = true
        try {
          const compressed = await imageCompression(file, {
            maxWidthOrHeight: 1024,
            maxSizeMB: 0.3,
            useWebWorker: true,
          })

          compressedFile.value = compressed
          capturedImage.value = await fileToBase64(compressed)
          resolve(compressed)
        } catch (error) {
          console.error('[useCamera] 压缩失败:', error)
          resolve(null)
        } finally {
          isCapturing.value = false
          document.body.removeChild(input)
        }
      }

      input.oncancel = () => {
        resolve(null)
        document.body.removeChild(input)
      }

      document.body.appendChild(input)
      input.click()
    })
  }

  /**
   * 生成缩略图 (base64, ~20KB)
   */
  async function generateThumbnail(file: File): Promise<string> {
    const compressed = await imageCompression(file, {
      maxWidthOrHeight: 200,
      maxSizeMB: 0.02,
      useWebWorker: true,
    })
    return fileToBase64(compressed)
  }

  /**
   * 清除拍照数据
   */
  function clearCapture() {
    isCapturing.value = false
    capturedImage.value = null
    compressedFile.value = null
  }

  return {
    isCapturing,
    capturedImage,
    compressedFile,
    captureImage,
    generateThumbnail,
    clearCapture,
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
