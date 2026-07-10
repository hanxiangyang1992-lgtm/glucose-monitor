<template>
  <van-tabbar v-model="active" route fixed placeholder safe-area-inset-bottom>
    <van-tabbar-item to="/" icon="home-o">首页</van-tabbar-item>
    <van-tabbar-item to="/meals" icon="orders-o">饮食</van-tabbar-item>
    <van-tabbar-item to="/glucose" icon="chart-trending-o">血糖</van-tabbar-item>
    <van-tabbar-item to="/report" icon="medal-o">报告</van-tabbar-item>
    <!-- 家庭 Tab 仅对 child 角色显示 -->
    <van-tabbar-item v-if="authStore.isChild" to="/family" icon="friends-o">家庭</van-tabbar-item>
    <!-- 设置对所有角色显示 -->
    <van-tabbar-item to="/settings" icon="setting-o">设置</van-tabbar-item>
  </van-tabbar>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()
const active = ref(0)
</script>

<style scoped>
:deep(.van-tabbar-item) {
  font-size: 14px;
}

:deep(.van-tabbar-item--active) {
  color: var(--color-primary);
}
</style>
