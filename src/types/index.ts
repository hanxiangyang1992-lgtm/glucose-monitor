export * from './user'
export * from './meal'
export * from './glucose'
export * from './report'

export interface SyncEntry {
  id?: number
  table_name: string
  record_id: string
  action: 'create' | 'update' | 'delete'
  payload: string  // JSON
  created_at: string
  retry_count: number
}

export interface SyncStatus {
  pending: number
  lastSync: string | null
  isOnline: boolean
  isSyncing: boolean
}

export interface ApiQuota {
  api_name: string
  daily_used: number
  total_used: number
  last_reset_date: string
  daily_limit: number
}
