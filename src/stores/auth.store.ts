import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { FamilyMember, Family } from '@/types'
import { authService } from '@/services/auth.service'

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref<FamilyMember | null>(null)
  const currentFamily = ref<Family | null>(null)
  const familyMembers = ref<FamilyMember[]>([])
  const isLoading = ref(false)
  const isLoggedIn = computed(() => !!currentUser.value)
  const isElder = computed(() => currentUser.value?.role === 'elder')
  const isChild = computed(() => currentUser.value?.role === 'child')

  /** 当前查看的成员（子女端可切换查看对象） */
  const viewingMember = ref<FamilyMember | null>(null)
  const viewingMemberId = computed(() => viewingMember.value?.id || currentUser.value?.id || '')

  /** 从 localStorage 恢复登录状态 */
  async function init() {
    isLoading.value = true
    try {
      const user = await authService.getCurrentUser()
      if (user) {
        currentUser.value = user
        const family = await authService.getFamily(user.family_id)
        currentFamily.value = family
        familyMembers.value = await authService.getFamilyMembers(user.family_id)
        viewingMember.value = user
      }
    } finally {
      isLoading.value = false
    }
  }

  /** 子女通过邀请码加入家庭（支持云端查找） */
  async function joinAsChild(name: string, inviteCode: string) {
    isLoading.value = true
    try {
      // 1. 尝试从云端查找家庭
      const { syncService, isSyncAvailable } = await import('@/services/sync.service')
      let family: Family | null = null

      if (isSyncAvailable()) {
        family = await syncService.findFamilyByInviteCode(inviteCode)
      }

      // 2. 如果云端没找到，从本地查找
      if (!family) {
        family = await authService.joinFamily(inviteCode, '', name)
        if (!family) throw new Error('邀请码无效，请检查后重试')
      }

      // 3. 创建子女账户（如果已存在则复用）
      const member = await authService.findOrCreateMember(name, 'child')

      // 4. 关联到家庭
      await authService.joinFamily(inviteCode, member.id, name)

      currentUser.value = { ...member, family_id: family.id }
      viewingMember.value = currentUser.value
      currentFamily.value = family

      // 5. 从云端拉取家庭成员及其数据
      if (isSyncAvailable()) {
        await syncService.pullFamilyData(family.id, member.id)
        await syncService.uploadMember({ ...member, family_id: family.id })
      }

      familyMembers.value = await authService.getFamilyMembers(family.id)

      // 子女默认查看第一个长辈
      const elder = familyMembers.value.find(m => m.role === 'elder')
      if (elder) {
        viewingMember.value = elder
      }
    } finally {
      isLoading.value = false
    }
  }

  /** 极简登录：按姓名一键登录（无需密码），自动云端同步 */
  async function simpleLogin(name: string) {
    isLoading.value = true
    try {
      const member = await authService.findOrCreateMember(name)
      currentUser.value = member
      viewingMember.value = member
      const family = await authService.getFamily(member.family_id)
      currentFamily.value = family
      familyMembers.value = await authService.getFamilyMembers(member.family_id)

      // 云端同步：上传家庭和成员，拉取其他成员数据
      const { syncService, isSyncAvailable } = await import('@/services/sync.service')
      if (isSyncAvailable() && family) {
        syncService.uploadFamily(family)
        syncService.uploadMember(member)
        syncService.pushAll(member.id)
      }

      // GitHub Gist 同步：拉取云端数据
      const { isGistSyncConfigured, githubSyncService, getGistId } = await import('@/services/gist-sync.service')
      if (isGistSyncConfigured()) {
        githubSyncService.pullData(getGistId()!).then(payload => {
          if (payload) {
            githubSyncService.importFromGist(getGistId()!).catch(() => {})
          }
        }).catch(() => {})
      }
    } finally {
      isLoading.value = false
    }
  }

  /** 注册 */
  async function register(email: string, password: string, name: string) {
    isLoading.value = true
    try {
      const member = await authService.register(email, password, name)
      currentUser.value = member
      viewingMember.value = member
      const family = await authService.getFamily(member.family_id)
      currentFamily.value = family
      familyMembers.value = [member]
    } finally {
      isLoading.value = false
    }
  }

  /** 登录 */
  async function login(email: string, password: string) {
    isLoading.value = true
    try {
      const member = await authService.login(email, password)
      currentUser.value = member
      viewingMember.value = member
      const family = await authService.getFamily(member.family_id)
      currentFamily.value = family
      familyMembers.value = await authService.getFamilyMembers(member.family_id)
    } finally {
      isLoading.value = false
    }
  }

  /** 登出 */
  async function logout() {
    await authService.logout()
    currentUser.value = null
    currentFamily.value = null
    familyMembers.value = []
    viewingMember.value = null
  }

  /** 子女切换查看对象 */
  async function switchViewingMember(memberId: string) {
    const member = familyMembers.value.find(m => m.id === memberId)
    if (member) {
      viewingMember.value = member
    }
  }

  /** 刷新家庭成员列表 */
  async function refreshFamilyMembers() {
    if (!currentUser.value) return
    familyMembers.value = await authService.getFamilyMembers(currentUser.value.family_id)
  }

  return {
    currentUser,
    currentFamily,
    familyMembers,
    isLoading,
    isLoggedIn,
    isElder,
    isChild,
    viewingMember,
    viewingMemberId,
    init,
    simpleLogin,
    joinAsChild,
    register,
    login,
    logout,
    switchViewingMember,
    refreshFamilyMembers,
  }
})
