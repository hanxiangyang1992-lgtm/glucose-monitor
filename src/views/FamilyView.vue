<template>
  <div class="family-page">
    <van-nav-bar title="家庭管理" fixed placeholder />

    <div class="page-body">
      <!-- 家庭信息卡片 -->
      <div class="section-card" v-if="authStore.currentFamily">
        <div class="family-header">
          <div class="family-name">{{ authStore.currentFamily.name }}</div>
          <van-tag type="primary" size="medium">家庭</van-tag>
        </div>

        <!-- 邀请码 -->
        <div class="invite-section">
          <div class="invite-label">家庭邀请码</div>
          <div class="invite-code-row">
            <span class="invite-code">{{ authStore.currentFamily.invite_code }}</span>
            <van-button size="small" round plain type="primary" @click="copyInviteCode">
              复制
            </van-button>
          </div>
          <div class="invite-hint">
            将此邀请码发给子女，子女在登录页输入即可查看您的数据
          </div>
        </div>
      </div>

      <!-- 家庭成员列表 -->
      <div class="section-card">
        <div class="section-title">家庭成员</div>
        <div class="member-list">
          <div
            v-for="member in authStore.familyMembers"
            :key="member.id"
            class="member-item"
            :class="{ active: member.id === authStore.viewingMemberId }"
            @click="switchMember(member.id)"
          >
            <van-image
              width="44"
              height="44"
              round
              :src="member.avatar_url || 'https://img.yzcdn.cn/vant/cat.jpeg'"
              fit="cover"
            />
            <div class="member-info">
              <div class="member-name">
                {{ member.name }}
                <van-tag
                  :type="member.role === 'child' ? 'primary' : 'success'"
                  size="small"
                  class="role-tag"
                >
                  {{ member.role === 'child' ? '子女' : '长辈' }}
                </van-tag>
                <van-tag
                  v-if="member.id === authStore.currentUser?.id"
                  type="default"
                  size="small"
                  class="me-tag"
                >
                  我
                </van-tag>
              </div>
              <div v-if="member.health_conditions?.length" class="member-health">
                {{ member.health_conditions.join('、') }}
              </div>
            </div>
            <van-icon
              v-if="member.id === authStore.viewingMemberId"
              name="checked"
              size="20"
              color="#07c160"
            />
          </div>
        </div>
      </div>

      <!-- 说明提示 -->
      <div class="tips-card">
        <div class="tips-title">💡 使用说明</div>
        <div class="tips-list">
          <div class="tips-item">1. 长辈选择「爸爸」或「妈妈」直接进入，自动创建账户</div>
          <div class="tips-item">2. 在「家庭管理」页面把邀请码发给子女</div>
          <div class="tips-item">3. 子女输入邀请码即可查看全家数据</div>
          <div class="tips-item">4. 点击成员可切换查看不同人的记录</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'
import { showToast } from 'vant'

defineOptions({ name: 'FamilyView' })

const authStore = useAuthStore()
const appStore = useAppStore()

function switchMember(memberId: string) {
  authStore.switchViewingMember(memberId)
  const name = authStore.familyMembers.find(m => m.id === memberId)?.name || ''
  appStore.showMessage('已切换到' + name)
}

async function copyInviteCode() {
  if (!authStore.currentFamily) return
  try {
    await navigator.clipboard.writeText(authStore.currentFamily.invite_code)
    showToast({ message: '邀请码已复制', type: 'success' })
  } catch {
    showToast({ message: '复制失败，请手动复制', type: 'fail' })
  }
}
</script>

<style scoped>
.family-page {
  min-height: 100vh;
  background: #f7f8fa;
}

.page-body {
  padding-bottom: 80px;
}

.section-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  margin: 12px 16px;
}

.family-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.family-name {
  font-size: 20px;
  font-weight: 700;
  color: #333;
}

.invite-section {
  background: #f7f8fa;
  border-radius: 10px;
  padding: 14px;
}

.invite-label {
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.invite-code-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.invite-code {
  font-size: 32px;
  font-weight: 800;
  letter-spacing: 6px;
  color: #07c160;
  font-family: monospace;
}

.invite-hint {
  font-size: 12px;
  color: #aaa;
  line-height: 1.5;
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: #333;
  margin-bottom: 12px;
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.2s;
}

.member-item:active {
  background: #f5f5f5;
}

.member-item.active {
  background: #f0f9f0;
}

.member-info {
  flex: 1;
  min-width: 0;
}

.member-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.role-tag, .me-tag {
  font-size: 11px;
}

.member-health {
  font-size: 13px;
  color: #999;
}

.tips-card {
  background: linear-gradient(135deg, #f0f9f0, #e8f5e9);
  border-radius: 12px;
  padding: 16px;
  margin: 12px 16px;
}

.tips-title {
  font-size: 15px;
  font-weight: 700;
  color: #333;
  margin-bottom: 10px;
}

.tips-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tips-item {
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}
</style>