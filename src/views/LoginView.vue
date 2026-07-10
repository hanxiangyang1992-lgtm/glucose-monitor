<template>
  <div class="login-page">
    <!-- URL 分享数据检测横幅（仿旧项目 updateTip） -->
    <div class="url-share-banner" v-if="urlShareSummary" :class="{ show: urlShareSummary }">
      <div class="banner-text">
        检测到家人分享的数据：{{ urlShareSummary.by }} 导出的 {{ urlShareSummary.meals }}餐 + {{ urlShareSummary.glucose }}条血糖
      </div>
      <van-button size="small" type="primary" round :loading="isUrlImporting" @click="handleUrlImport">
        立即同步
      </van-button>
    </div>

    <div class="logo-area">
      <div class="logo-icon">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#07c160" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </div>
      <h1 class="logo-title">血糖饮食监测</h1>
      <p class="logo-subtitle">守护家人健康，从每一餐开始</p>
    </div>

    <div class="login-content">
      <!-- 长辈入口 -->
      <p class="select-title">我是长辈，记录我的数据</p>
      <div class="identity-cards">
        <div class="identity-card" @click="handleLogin('爸爸')">
          <div class="card-avatar dad-avatar">👨</div>
          <div class="card-name">爸爸</div>
          <div class="card-desc">记录饮食与血糖</div>
        </div>
        <div class="identity-card" @click="handleLogin('妈妈')">
          <div class="card-avatar mom-avatar">👩</div>
          <div class="card-name">妈妈</div>
          <div class="card-desc">记录饮食与血糖</div>
        </div>
      </div>

      <!-- 分割线 -->
      <div class="divider">
        <span class="divider-text">或者</span>
      </div>

      <!-- 子女入口 -->
      <p class="select-title">我是子女，查看家人数据</p>
      <div class="child-form">
        <van-field
          v-model="childName"
          label="姓名"
          placeholder="请输入您的称呼"
          clearable
          class="field-item"
        />
        <van-field
          v-model="inviteCode"
          label="邀请码"
          placeholder="家人提供的6位邀请码"
          maxlength="6"
          clearable
          class="field-item"
        />
        <van-button
          type="primary"
          block
          round
          size="large"
          :loading="isJoining"
          :disabled="!childName || inviteCode.length < 6"
          @click="handleJoinAsChild"
        >
          加入家庭
        </van-button>

        <div class="divider">
          <span class="divider-text">或者</span>
        </div>

        <input
          ref="fileInputRef"
          type="file"
          accept=".json"
          style="display:none"
          @change="handleFileImport"
        />
        <van-button
          plain
          block
          round
          size="large"
          :loading="isImporting"
          @click="fileInputRef?.click()"
        >
          📂 导入数据文件
        </van-button>
        <div class="import-hint">家人导出的 .json 数据文件</div>

        <div class="divider">
          <span class="divider-text">或者</span>
        </div>

        <van-field
          v-model="syncCode"
          label="同步码"
          placeholder="家人提供的32位同步码"
          clearable
          class="field-item"
        />
        <van-button
          plain
          block
          round
          size="large"
          :loading="isSyncing"
          :disabled="!syncCode"
          @click="handleGistSync"
        >
          ☁️ 从云端同步
        </van-button>
        <div class="import-hint">家人在设置页启用同步后获得</div>
      </div>

      <div class="info-tip">
        <van-icon name="info-o" />
        <span>邀请码在家人应用的「家庭管理」页面获取</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { useAuthStore } from '@/stores/auth.store'
import { transferService } from '@/services/transfer.service'
import { githubSyncService } from '@/services/gist-sync.service'
import { hasUrlShareData, getUrlShareSummary, importFromUrlHash } from '@/services/url-share.service'

const router = useRouter()
const authStore = useAuthStore()

const childName = ref('')
const inviteCode = ref('')
const isJoining = ref(false)
const isImporting = ref(false)
const isSyncing = ref(false)
const syncCode = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)

// URL 分享数据
const urlShareSummary = ref<ReturnType<typeof getUrlShareSummary>>(null)
const isUrlImporting = ref(false)

onMounted(() => {
  if (hasUrlShareData()) {
    urlShareSummary.value = getUrlShareSummary()
  }
})

async function handleUrlImport() {
  isUrlImporting.value = true
  try {
    showToast({ message: '正在导入共享数据...', type: 'loading', duration: 0 })
    const result = await importFromUrlHash()
    // 自动登录为第一个成员
    const { db } = await import('@/db')
    const members = await db.members.toArray()
    if (members.length > 0) {
      await authStore.simpleLogin(members[0].name)
      showToast({
        message: `导入完成！${result.members}人, ${result.meals}餐, ${result.glucose}条血糖`,
        type: 'success',
        duration: 2000,
      })
      setTimeout(() => router.replace('/'), 1500)
    }
  } catch (err: any) {
    showDialog({ message: err.message || '导入失败' })
  } finally {
    isUrlImporting.value = false
  }
}

async function handleLogin(name: string) {
  try {
    await authStore.simpleLogin(name)
    showToast({ message: `欢迎，${name}！`, type: 'success', duration: 1000 })
    router.replace('/')
  } catch (err: any) {
    showToast({ message: err.message || '登录失败', type: 'fail' })
  }
}

async function handleJoinAsChild() {
  if (!childName.value) {
    showToast({ message: '请输入您的称呼', type: 'fail' })
    return
  }
  if (inviteCode.value.length < 6) {
    showToast({ message: '请输入完整的6位邀请码', type: 'fail' })
    return
  }

  isJoining.value = true
  try {
    await authStore.joinAsChild(childName.value, inviteCode.value)
    showToast({ message: `欢迎，${childName.value}！`, type: 'success', duration: 1000 })
    router.replace('/')
  } catch (err: any) {
    showDialog({ message: err.message || '加入失败，请检查邀请码' })
  } finally {
    isJoining.value = false
  }
}

async function handleFileImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  isImporting.value = true
  try {
    // 1. 读取并验证
    showToast({ message: '正在导入数据...', type: 'loading', duration: 0 })
    const data = await transferService.readImportFile(file)

    // 2. 导入到本地
    const result = await transferService.importData(data)

    // 3. 自动登录为导入数据的第一个成员
    if (data.members.length > 0) {
      const firstMember = data.members[0]
      await authStore.simpleLogin(firstMember.name)
      showToast({
        message: `导入完成！${result.members}人, ${result.meals}餐, ${result.glucose}条血糖`,
        type: 'success',
        duration: 2000,
      })
      setTimeout(() => router.replace('/'), 1500)
    } else {
      showToast({ message: '导入完成', type: 'success' })
    }
  } catch (err: any) {
    showDialog({ message: err.message || '导入失败' })
  } finally {
    isImporting.value = false
    // 重置 input，允许重新选择同一文件
    if (fileInputRef.value) fileInputRef.value.value = ''
  }
}

async function handleGistSync() {
  if (!syncCode.value) return
  isSyncing.value = true
  try {
    showToast({ message: '正在从云端拉取数据...', type: 'loading', duration: 0 })
    const result = await githubSyncService.importFromGist(syncCode.value.trim())

    // 自动登录为第一个成员
    const { db } = await import('@/db')
    const members = await db.members.toArray()
    if (members.length > 0) {
      await authStore.simpleLogin(members[0].name)
      showToast({
        message: `同步完成！${result.members}人, ${result.meals}餐, ${result.glucose}条血糖`,
        type: 'success',
        duration: 2000,
      })
      setTimeout(() => router.replace('/'), 1500)
    }
  } catch (err: any) {
    showDialog({ message: err.message || '同步失败，请检查同步码' })
  } finally {
    isSyncing.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #e8f7ee 0%, #f5f5f5 40%);
  padding-bottom: env(safe-area-inset-bottom);
}

.logo-area {
  text-align: center;
  padding: 48px 16px 24px;
}

.logo-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(7, 193, 96, 0.12);
  margin-bottom: 12px;
}

.logo-title {
  font-size: 22px;
  font-weight: 700;
  color: #07c160;
  margin: 0;
}

.logo-subtitle {
  font-size: 14px;
  color: #888;
  margin-top: 6px;
}

.login-content {
  flex: 1;
  padding: 0 20px;
}

.select-title {
  text-align: center;
  font-size: 15px;
  color: #666;
  font-weight: 600;
  margin-bottom: 16px;
}

.identity-cards {
  display: flex;
  gap: 14px;
  justify-content: center;
}

.identity-card {
  flex: 1;
  max-width: 150px;
  background: #fff;
  border-radius: 14px;
  padding: 24px 14px 20px;
  text-align: center;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  cursor: pointer;
  transition: transform 0.2s;
}

.identity-card:active {
  transform: scale(0.96);
}

.card-avatar {
  font-size: 42px;
  width: 64px;
  height: 64px;
  line-height: 64px;
  border-radius: 50%;
  margin: 0 auto 10px;
}

.dad-avatar { background: #e3f2fd; }
.mom-avatar { background: #fce4ec; }

.card-name {
  font-size: 18px;
  font-weight: 700;
  color: #333;
  margin-bottom: 4px;
}

.card-desc {
  font-size: 12px;
  color: #999;
}

.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 24px 0;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #ddd;
}

.divider-text {
  font-size: 13px;
  color: #bbb;
}

.child-form {
  background: #fff;
  border-radius: 14px;
  padding: 12px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
}

.field-item {
  border-radius: 8px;
  margin-bottom: 8px;
  background: #f7f8fa;
}

.field-item :deep(.van-field__label) {
  width: 4em;
}

.child-form .van-button {
  margin-top: 8px;
  height: 48px;
  font-size: 16px;
}

.import-hint {
  text-align: center;
  font-size: 12px;
  color: #bbb;
  margin-top: 6px;
}

.info-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 20px;
  font-size: 12px;
  color: #bbb;
}

/* URL 分享数据横幅 */
.url-share-banner {
  display: none;
  background: #e6f7ff;
  border-bottom: 1px solid #91d5ff;
  padding: 12px 16px;
  flex-direction: column;
  gap: 8px;
  align-items: center;
}

.url-share-banner.show {
  display: flex;
}

.banner-text {
  font-size: 13px;
  color: #1890ff;
  text-align: center;
  line-height: 1.5;
}
</style>
