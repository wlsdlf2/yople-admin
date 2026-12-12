import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { UserIdentity } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { authCallbackUrl, clearLinking, markLinking } from '../lib/auth'

const providerLabels: Record<string, string> = { email: '이메일', kakao: '카카오' }

function linkErrorMessage(code: string): string {
  if (code.includes('identity_already_exists') || code.includes('already linked')) {
    return '이 카카오 계정은 이미 다른 계정에 연결되어 있습니다. 로그아웃 후 카카오로 로그인해 가입 신청 화면에서 "기존 회원이에요"를 누른 뒤 다시 연결해 주세요. 가입 신청 화면이 나오지 않으면 관리자에게 문의하세요.'
  }
  if (code.includes('manual_linking_disabled')) {
    return '계정 연결 기능이 꺼져 있습니다. 관리자에게 문의하세요.'
  }
  return `카카오 연결에 실패했습니다. (${code})`
}

/** 설정 화면의 '로그인 연동' 섹션: 카카오 계정 연결/해제 */
export function LoginConnections() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [identities, setIdentities] = useState<UserIdentity[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const load = async () => {
    const { data } = await supabase.auth.getUserIdentities()
    setIdentities(data?.identities ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
    if (searchParams.get('linked') === '1') {
      setMessage({ type: 'success', text: '카카오 계정이 연결되었습니다. 이제 카카오로 로그인할 수 있습니다.' })
    }
    const linkError = searchParams.get('link_error')
    if (linkError) setMessage({ type: 'error', text: linkErrorMessage(linkError) })
    if (searchParams.has('linked') || searchParams.has('link_error')) {
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 카카오 화면에서 뒤로 가기로 돌아온 경우: '처리 중' 상태와 연결 플래그 초기화
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      setBusy(false)
      clearLinking()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const kakao = identities.find((i) => i.provider === 'kakao')

  const handleLink = async () => {
    setMessage(null)
    setBusy(true)
    markLinking()
    const { error } = await supabase.auth.linkIdentity({
      provider: 'kakao',
      options: { redirectTo: authCallbackUrl() },
    })
    if (error) {
      clearLinking()
      setMessage({ type: 'error', text: linkErrorMessage(error.code ?? error.message) })
      setBusy(false)
    }
    // 성공 시 카카오 페이지로 이동하므로 busy 유지
  }

  const handleUnlink = async () => {
    if (!kakao) return
    setMessage(null)
    setBusy(true)
    const { error } = await supabase.auth.unlinkIdentity(kakao)
    if (error) {
      setMessage({ type: 'error', text: `연결 해제에 실패했습니다. (${error.message})` })
    } else {
      setMessage({ type: 'success', text: '카카오 연결을 해제했습니다.' })
      await load()
    }
    setBusy(false)
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200">
      <div className="p-5 border-b border-slate-100">
        <p className="text-sm font-medium text-slate-800">로그인 연동</p>
        <p className="text-xs text-slate-500 mt-0.5">카카오 계정을 연결하면 카카오로도 로그인할 수 있습니다</p>
      </div>
      <div className="p-5 space-y-3">
        {loading ? (
          <p className="text-sm text-slate-500">불러오는 중…</p>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              연결된 로그인 수단: {identities.map((i) => providerLabels[i.provider] ?? i.provider).join(', ') || '없음'}
            </p>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-800">카카오</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {kakao ? (kakao.identity_data?.email as string | undefined) ?? '연결됨' : '연결되지 않음'}
                </p>
              </div>
              {kakao ? (
                identities.length > 1 && (
                  <button
                    type="button"
                    onClick={handleUnlink}
                    disabled={busy}
                    className="cursor-pointer px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    연결 해제
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={handleLink}
                  disabled={busy}
                  className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#FEE500] text-black/85 text-sm font-medium hover:brightness-95 disabled:opacity-50"
                >
                  카카오 연결
                </button>
              )}
            </div>
          </>
        )}
        {message && (
          <p className={`text-xs ${message.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>{message.text}</p>
        )}
      </div>
    </div>
  )
}
