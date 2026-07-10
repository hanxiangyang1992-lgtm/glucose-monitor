<template>
  <van-nav-bar
    :title="displayTitle"
    :left-arrow="showBack"
    @click-left="$router.back()"
    class="app-header"
  >
    <!-- 右侧：成员切换下拉（仅子女端显示） -->
    <template #right v-if="authStore.isChild">
      <van-popover
        v-model:show="showPopover"
        :actions="memberActions"
        @select="onMemberSelect"
        placement="bottom-end"
      >
        <template #reference>
          <van-icon name="friends-o" size="22" />
        </template>
      </van-popover>
    </template>
  </van-nav-bar>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

interface Props {
  title: string
  showBack?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showBack: false,
})

const authStore = useAuthStore()
const showPopover = ref(false)

/** 生成家庭成员 actions */
const memberActions = computed(() =>
  authStore.familyMembers
    .filter(m => m.role === 'elder')
    .map(m => ({
      text: m.name,
      value: m.id,
    }))
)

/** 显示标题：子女端查看老人时带成员名称 */
const displayTitle = computed(() => {
  if (authStore.isChild && authStore.viewingMember && authStore.viewingMember.role === 'elder') {
    return `${authStore.viewingMember.name}的${props.title}`
  }
  return props.title
})

/** 切换查看成员 */
function onMemberSelect(action: { value: string }) {
  authStore.switchViewingMember(action.value)
  showPopover.value = false
}
</script>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.app-header :deep(.van-nav-bar__title) {
  font-size: 20px;
}
</style>
