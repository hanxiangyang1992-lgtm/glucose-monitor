<template>
  <div class="settings-page">
    <van-nav-bar title="设置" fixed placeholder />

    <div class="page-body">
      <!-- 当前用户信息 -->
      <van-cell-group inset>
        <van-cell title="当前用户" :value="authStore.currentUser?.name || ''" />
        <van-cell title="家庭" :value="authStore.currentFamily?.name || ''" />
        <van-cell title="角色" :value="authStore.currentUser?.role === 'elder' ? '长辈' : '子女'" />
      </van-cell-group>

      <!-- 一般设置 -->
      <div class="section-title">一般</div>
      <van-cell-group inset>
        <van-cell title="PWA已安装" center>
          <template #right-icon>
            <van-switch :model-value="isPWAInstalled" disabled size="24" />
          </template>
        </van-cell>
        <van-cell title="网络状态" center>
          <template #right-icon>
            <van-tag :type="appStore.isOnline ? 'success' : 'danger'" size="medium">
              {{ appStore.isOnline ? '在线' : '离线' }}
            </van-tag>
          </template>
        </van-cell>
      </van-cell-group>

      <!-- GitHub 云端同步 -->
      <div class="section-title">☁️ 云端同步</div>
      <van-cell-group inset>
        <!-- 未配置：输入 token -->
        <template v-if="!gistSyncActive">
          <div class="sync-setup">
            <p class="sync-desc">
              使用 GitHub Gist 实现跨设备数据同步。<br />
              需要创建一个只有 Gist 权限的 token。
            </p>
            <van-field
              v-model="githubToken"
              type="password"
              placeholder="粘贴 GitHub Token"
              clearable
            />
            <van-button
              type="primary"
              size="small"
              round
              block
              :loading="isSettingSync"
              :disabled="!githubToken"
              @click="handleSetupGistSync"
            >
              启用同步
            </van-button>
            <div class="sync-help">
              <a href="https://github.com/settings/tokens?type=beta" target="_blank">
                点此创建 GitHub Token →
              </a>
              <p class="sync-help-detail">选 Fine-grained token → Only select repositories → 权限选 Gist 读写</p>
            </div>
          </div>
        </template>

        <!-- 已配置 -->
        <template v-else>
          <van-cell title="同步状态" value="已启用" label="GitHub Gist" />
          <van-cell title="同步码" :value="gistSyncCode">
            <template #right-icon>
              <van-button size="small" round plain type="primary" @click="copySyncCode">复制</van-button>
            </template>
          </van-cell>
          <van-cell title="手动同步" is-link @click="handleManualSync">
            <template #label>
              <span class="cell-label">上传本地数据到云端</span>
            </template>
          </van-cell>
          <van-cell title="断开同步" is-link @click="handleDisconnectSync" />
        </template>
      </van-cell-group>

      <!-- 数据管理 -->
      <div class="section-title">📤 数据共享</div>
      <van-cell-group inset>
        <van-cell title="复制分享链接" is-link @click="handleCopyShareLink">
          <template #label>
            <span class="cell-label">链接自带全部数据，微信发给家人即可同步（最快！）</span>
          </template>
        </van-cell>
        <van-cell title="导出数据文件" is-link @click="handleExport">
          <template #label>
            <span class="cell-label">导出 JSON 文件，适合大量数据备份</span>
          </template>
        </van-cell>
        <van-cell title="食物数据库版本" value="v1.0 (内置200+种)" />
        <van-cell title="清除本地数据" is-link @click="clearLocalData" />
      </van-cell-group>

      <!-- 关于 -->
      <div class="section-title">关于</div>
      <van-cell-group inset>
        <van-cell title="应用版本" value="1.0.0" />
        <van-cell title="技术栈" value="Vue 3 + Vant + PWA" />
        <van-cell title="数据存储" value="Dexie本地 + Supabase云同步" />
      </van-cell-group>

      <!-- 退出登录 -->
      <div class="logout-section">
        <van-button
          type="danger"
          block
          round
          size="large"
          @click="handleLogout"
        >
          退出登录
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showDialog, showToast } from 'vant'
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'
import { db } from '@/db'
import { transferService } from '@/services/transfer.service'
import { githubSyncService, isGistSyncConfigured, getGistId, getGistToken, saveGistId, clearGistSync } from '@/services/gist-sync.service'
import { copyShareLink } from '@/services/url-share.service'

defineOptions({ name: 'SettingsView' })

const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()

const isPWAInstalled = ref(false)

// GitHub Gist 同步
const githubToken = ref('')
const isSettingSync = ref(false)
const gistSyncActive = computed(() => isGistSyncConfigured())
const gistSyncCode = computed(() => getGistId() || '')

onMounted(() => {
  isPWAInstalled.value = window.matchMedia('(display-mode: standalone)').matches
})

// ===== GitHub Gist 同步 =====
async function handleSetupGistSync() {
  isSettingSync.value = true
  try {
    showToast({ message: '验证 Token...', type: 'loading', duration: 0 })
    const valid = await githubSyncService.validateToken(githubToken.value)
    if (!valid) {
      showToast({ message: 'Token 无效，请检查', type: 'fail' })
      return
    }
    showToast({ message: '创建同步...', type: 'loading', duration: 0 })
    const gistId = await githubSyncService.createGist(githubToken.value, authStore.viewingMemberId)
    showToast({ message: `同步已启用！同步码：${gistId.slice(0,8)}...`, type: 'success', duration: 3000 })
  } catch (err: any) {
    showToast({ message: err.message || '启用失败', type: 'fail' })
  } finally {
    isSettingSync.value = false
  }
}

async function handleManualSync() {
  try {
    showToast({ message: '正在同步...', type: 'loading', duration: 0 })
    await githubSyncService.pushData(authStore.viewingMemberId)
    showToast({ message: '同步完成', type: 'success' })
  } catch (err: any) {
    showToast({ message: '同步失败: ' + (err.message || ''), type: 'fail' })
  }
}

async function copySyncCode() {
  try {
    await navigator.clipboard.writeText(gistSyncCode.value)
    showToast({ message: '同步码已复制', type: 'success' })
  } catch {
    showToast({ message: '复制失败，请手动复制', type: 'fail' })
  }
}

async function handleDisconnectSync() {
  try {
    await showDialog({
      title: '断开同步',
      message: '断开后子女将无法查看最新数据。确定断开？',
      showCancelButton: true,
      confirmButtonText: '断开',
      cancelButtonText: '取消',
    })
    clearGistSync()
    showToast({ message: '已断开同步', type: 'success' })
  } catch { /* 取消 */ }
}

async function handleExport() {
  try {
    showToast({ message: '正在导出数据...', type: 'loading', duration: 0 })
    await transferService.downloadExport(authStore.viewingMemberId)
    showToast({ message: '数据已导出，可通过微信发送给子女', type: 'success' })
  } catch (err: any) {
    showToast({ message: '导出失败: ' + (err.message || '未知错误'), type: 'fail' })
  }
}

async function handleCopyShareLink() {
  try {
    showToast({ message: '正在生成分享链接...', type: 'loading', duration: 0 })
    await copyShareLink(authStore.viewingMemberId)
    showToast({ message: '链接已复制！微信发给家人即可同步数据', type: 'success', duration: 2500 })
  } catch (err: any) {
    showToast({ message: '复制失败: ' + (err.message || ''), type: 'fail' })
  }
}

async function clearLocalData() {
  try {
    await showDialog({
      title: '确认清除',
      message: '将清除所有本地存储的数据（包括血糖记录、饮食记录、家庭成员等）。此操作不可撤销！',
      showCancelButton: true,
      confirmButtonText: '确认清除',
      confirmButtonColor: '#ee0a24',
      cancelButtonText: '取消',
    })

    await db.delete()
    showToast({ message: '数据已清除，即将刷新页面', type: 'success' })
    setTimeout(() => {
      window.location.reload()
    }, 1000)
  } catch {
    // 用户取消
  }
}

async function handleLogout() {
  try {
    await showDialog({
      title: '退出登录',
      message: '确定退出当前账号吗？',
      showCancelButton: true,
      confirmButtonText: '退出',
      cancelButtonText: '取消',
    })

    await authStore.logout()
    router.replace('/login')
  } catch {
    // 用户取消
  }
}
</script>

<style scoped>
.settings-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 80px;
}

.section-title {
  font-size: 14px;
  color: #999;
  padding: 16px 16px 8px;
}

.logout-section {
  padding: 32px 16px;
}

.sync-setup {
  padding: 12px 16px 16px;
}

.sync-desc {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin: 0 0 12px;
}

.sync-setup .van-field {
  background: #f7f8fa;
  border-radius: 8px;
  margin-bottom: 12px;
  padding: 8px 12px;
}

.sync-setup .van-button {
  margin-bottom: 12px;
}

.sync-help {
  text-align: center;
}

.sync-help a {
  font-size: 14px;
  color: #07c160;
  text-decoration: none;
}

.sync-help-detail {
  font-size: 11px;
  color: #aaa;
  margin: 4px 0 0;
}
</style>