import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Role = 'admin' | 'owner' | 'manager' | 'staff'

export interface UserProfile {
  id: string
  role: Role
  approved: boolean
}

/** OAuth 로그인/연결 후 돌아올 주소. 로컬과 배포 환경 모두에서 동작하도록 현재 origin 기준 */
export function authCallbackUrl(): string {
  return new URL('/auth/callback', window.location.origin).toString()
}

/** 설정 화면에서 '카카오 연결'을 시작했는지 콜백 페이지에 전달하는 플래그 */
const LINKING_KEY = 'kakaoLinking'

export function markLinking() {
  try { sessionStorage.setItem(LINKING_KEY, '1') } catch { /* 무시 */ }
}

export function isLinking(): boolean {
  try { return sessionStorage.getItem(LINKING_KEY) === '1' } catch { return false }
}

export function clearLinking() {
  try { sessionStorage.removeItem(LINKING_KEY) } catch { /* 무시 */ }
}

export async function signInWithKakao() {
  // 설정 화면에서 연결을 시도하다 중단한 흔적이 남아 있으면 일반 로그인이 '연결'로 처리되므로 제거
  clearLinking()
  return supabase.auth.signInWithOAuth({
    provider: 'kakao',
    options: { redirectTo: authCallbackUrl() },
  })
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('users')
    .select('id, role, approved')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data as UserProfile | null
}

/** users 테이블에 승인 대기(staff) 행을 만든다. 이미 있으면(23505) 성공으로 본다. */
export async function createPendingProfile(user: User, name: string): Promise<string | null> {
  const { error } = await supabase.from('users').insert({
    id: user.id,
    email: user.email,
    name: name.trim() || null,
    role: 'staff',
    approved: false,
  })
  if (error && error.code !== '23505') return error.message
  return null
}

/** 카카오로 로그인(또는 연결)한 사용자인지 */
export function hasKakaoIdentity(user: User): boolean {
  const providers = (user.app_metadata?.providers ?? [user.app_metadata?.provider]) as string[]
  return providers.includes('kakao')
}

/** 카카오 프로필에서 가져온 닉네임 (없으면 빈 문자열) */
export function kakaoNickname(user: User): string {
  const meta = user.user_metadata ?? {}
  return (meta.name ?? meta.full_name ?? meta.nickname ?? meta.preferred_username ?? '') as string
}
