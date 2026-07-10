import { supabase } from '@/lib/supabase'
import { db } from '@/db'
import { generateId } from '@/utils/nutrition'
import type { Family, FamilyMember, MemberRole } from '@/types'

/** 检查 Supabase 是否已配置 */
function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL
  return !!url && !url.includes('your_supabase')
}

/** 生成 6 位随机数字邀请码 */
function generateInviteCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

const CURRENT_USER_KEY = 'current_user_id'

export const authService = {
  /** 注册（本地模式：直接存入 Dexie，自动创建家庭） */
  async register(email: string, password: string, name: string): Promise<FamilyMember> {
    if (isSupabaseConfigured()) {
      // Supabase 注册逻辑（待接入）
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) throw new Error(error.message)
      const userId = data.user!.id
      const family = await this.createFamily(`${name}的家庭`, userId)
      const member: FamilyMember = {
        id: userId,
        family_id: family.id,
        name,
        role: 'elder',
        email,
        created_at: new Date().toISOString(),
      }
      await db.members.add(member)
      localStorage.setItem(CURRENT_USER_KEY, member.id)
      return member
    }

    // 本地模式
    const existing = await db.members.toArray().then(arr => arr.find(m => m.email === email))
    if (existing) {
      throw new Error('该邮箱已被注册')
    }

    const memberId = generateId()
    const family = await this.createFamily(`${name}的家庭`, memberId)

    const member: FamilyMember = {
      id: memberId,
      family_id: family.id,
      name,
      role: 'elder',
      email,
      password,
      created_at: new Date().toISOString(),
    }

    await db.members.add(member)
    localStorage.setItem(CURRENT_USER_KEY, member.id)
    return member
  },

  /** 登录 */
  async login(email: string, password: string): Promise<FamilyMember> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(error.message)
      const userId = data.user!.id
      const member = await db.members.get(userId)
      if (!member) throw new Error('用户数据不存在')
      localStorage.setItem(CURRENT_USER_KEY, member.id)
      return member
    }

    // 本地模式
    const members = await db.members.toArray()
    const member = members.find(m => m.email === email)
    if (!member) {
      throw new Error('账号不存在，请先注册')
    }
    if (member.password !== password) {
      throw new Error('密码错误')
    }

    localStorage.setItem(CURRENT_USER_KEY, member.id)
    return member
  },

  /** 登出 */
  async logout(): Promise<void> {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut()
    }
    localStorage.removeItem(CURRENT_USER_KEY)
  },

  /** 获取当前用户 */
  async getCurrentUser(): Promise<FamilyMember | null> {
    const userId = localStorage.getItem(CURRENT_USER_KEY)
    if (!userId) return null

    const member = await db.members.get(userId)
    return member ?? null
  },

  /** 创建家庭（注册后自动创建，生成 6 位邀请码） */
  async createFamily(name: string, memberId: string): Promise<Family> {
    const family: Family = {
      id: generateId(),
      name,
      invite_code: generateInviteCode(),
      created_at: new Date().toISOString(),
    }

    await db.families.add(family)
    return family
  },

  /** 通过邀请码加入家庭 */
  async joinFamily(inviteCode: string, memberId: string, name: string): Promise<Family> {
    const families = await db.families.toArray()
    const family = families.find(f => f.invite_code === inviteCode)

    if (!family) {
      throw new Error('邀请码无效，请检查后重试')
    }

    // 检查是否已经是该家庭成员
    const existingMember = await db.members.get(memberId)
    if (existingMember && existingMember.family_id === family.id) {
      throw new Error('您已经是该家庭的成员')
    }

    // 更新成员的 family_id
    await db.members.update(memberId, { family_id: family.id })

    return family
  },

  /** 获取家庭成员列表 */
  async getFamilyMembers(familyId: string): Promise<FamilyMember[]> {
    return db.members.where('family_id').equals(familyId).toArray()
  },

  /** 极简模式：按姓名查找或创建用户（无需密码） */
  async findOrCreateMember(name: string, role: MemberRole = 'elder'): Promise<FamilyMember> {
    // 先查找是否已有同名用户
    const existing = await db.members.toArray().then(arr => arr.find(m => m.name === name))
    if (existing) {
      localStorage.setItem(CURRENT_USER_KEY, existing.id)
      return existing
    }

    // 查找是否已有家庭
    const families = await db.families.toArray()
    let family = families[0]
    if (!family) {
      family = await this.createFamily(`${name}的家庭`, '')
    }

    const memberId = generateId()
    const member: FamilyMember = {
      id: memberId,
      family_id: family.id,
      name,
      role,
      email: `${name}@local`,
      created_at: new Date().toISOString(),
    }

    await db.members.add(member)
    localStorage.setItem(CURRENT_USER_KEY, member.id)
    return member
  },

  /** 获取家庭信息 */
  async getFamily(familyId: string): Promise<Family | null> {
    const family = await db.families.get(familyId)
    return family ?? null
  },
}
