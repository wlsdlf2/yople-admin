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

/**
 * 카카오로 처음 로그인해 만들어진 계정을 되돌린다 (가입 신청 화면의 "기존 회원이에요").
 * - 카카오만 붙은 계정: 계정 자체를 삭제 (delete_own_unregistered_account RPC)
 * - 다른 로그인 수단(이메일 등)도 있는 미가입 계정: 카카오 연결만 해제
 * 이후 기존 계정에서 같은 카카오를 연결할 수 있게 된다. 실패 시 오류 메시지를 돌려준다.
 */
export async function discardKakaoSignup(): Promise<string | null> {
  const { data, error: idError } = await supabase.auth.getUserIdentities()
  if (idError || !data) return '계정 정보를 확인하지 못했습니다.'

  const kakao = data.identities.find((i) => i.provider === 'kakao')
  if (kakao && data.identities.length > 1) {
    const { error } = await supabase.auth.unlinkIdentity(kakao)
    if (error) return `카카오 연결 해제에 실패했습니다. (${error.message})`
  } else {
    const { error } = await supabase.rpc('delete_own_unregistered_account')
    if (error) return `처리에 실패했습니다. (${error.message})`
  }
  // 계정이 삭제되면 서버 로그아웃 요청이 실패할 수 있으므로 브라우저 세션만 정리
  await supabase.auth.signOut({ scope: 'local' })
  return null
}

/**
 * 가입 신청을 하지 않은 카카오 계정으로 로그인된 상태가 남아 있으면 정리한다.
 * ("기존 회원이에요"를 누르지 않고 뒤로 가서 이메일로 로그인하는 경우 대비)
 * 정리하지 않으면 그 카카오가 남은 계정에 묶여 기존 계정에서 연결할 수 없다.
 */
export async function discardPendingKakaoSession(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session || !hasKakaoIdentity(session.user)) return
  const profile = await fetchUserProfile(session.user.id)
  if (profile) return
  await discardKakaoSignup()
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
