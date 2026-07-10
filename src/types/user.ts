export type MemberRole = 'elder' | 'child'

export interface Family {
  id: string
  name: string
  invite_code: string
  created_at: string
}

export interface FamilyMember {
  id: string
  family_id: string
  name: string
  role: MemberRole
  email?: string
  password?: string
  avatar_url?: string
  birth_year?: number
  health_conditions?: string[]
  created_at: string
}
