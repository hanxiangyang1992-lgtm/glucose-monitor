<template>
  <div class="app-container">
    <!-- 仅在已登录状态下显示 header 和 tabbar -->
    <template v-if="authStore.isLoggedIn && currentRoute.name !== 'login'">
      <AppHeader :title="pageTitle" :show-back="showBackButton" />
      <main class="app-main">
        <router-view v-slot="{ Component }">
          <keep-alive :include="['HomeView']">
            <component :is="Component" />
          </keep-alive>
        </router-view>
      </main>
      <AppTabBar />
    </template>
    <template v-else>
      <router-view />
    </template>

    <!-- 全局 Toast -->
    <van-overlay
      :show="appStore.showToast"
      :z-index="9999"
      :lock-scroll="false"
      custom-style="background: transparent;"
    >
      <div class="toast-wrapper">
        <div class="toast-content">{{ appStore.toastMessage }}</div>
      </div>
    </van-overlay>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'
import AppHeader from '@/components/layout/AppHeader.vue'
import AppTabBar from '@/components/layout/AppTabBar.vue'

const authStore = useAuthStore()
const appStore = useAppStore()
const currentRoute = useRoute()

/** 页面标题：从路由 meta 读取 */
const pageTitle = computed(() => (currentRoute.meta.title as string) || '血糖管家')

/** 是否显示返回按钮 */
const showBackButton = computed(() => !!currentRoute.meta.showBack)
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
  padding: 12px 16px;
  padding-bottom: 70px; /* 给 tabbar 留空间 */
}

/* Toast 样式 */
.toast-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

.toast-content {
  background: rgba(0, 0, 0, 0.7);
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 16px;
  max-width: 80%;
}
</style>
