import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { clearLinking, isLinking as readLinking, fetchUserProfile } from '../lib/auth'

interface OAuthError {
  code: string | null
  description: string
}

/** Supabase가 리다이렉트 URL(query 또는 hash)에 실어 보낸 오류 */
function readOAuthError(): OAuthError | null {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const description = query.get('error_description') ?? hash.get('error_description')
  if (!description) return null
  return { code: query.get('error_code') ?? hash.get('error_code'), description }
}

/** 카카오 로그인/계정 연결 후 Supabase가 돌려보내는 페이지 */
export default function AuthCallback() {
  const navigate = useNavigate()
  const [oauthError] = useState(readOAuthError)
  const [error, setError] = useState<string | null>(() =>
    oauthError && !readLinking() ? oauthError.description : null
  )

  useEffect(() => {
    const isLinking = readLinking()
    if (oauthError) {
      if (isLinking) {
        clearLinking()
        navigate(`/dashboard/settings?link_error=${encodeURIComponent(oauthError.code ?? oauthError.description)}`, { replace: true })
      }
      return
    }

    let handled = false
    const route = async (session: Session) => {
      if (handled) return
      handled = true
      if (isLinking) {
        clearLinking()
        navigate('/dashboard/settings?linked=1', { replace: true })
        return
      }
      try {
        const profile = await fetchUserProfile(session.user.id)
        navigate(profile ? '/dashboard' : '/signup/complete', { replace: true })
      } catch {
        setError('사용자 정보를 확인하지 못했습니다. 다시 시도해 주세요.')
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) route(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) route(session)
    })
    const timeout = setTimeout(() => {
      if (!handled) setError('로그인 정보를 받지 못했습니다. 다시 시도해 주세요.')
    }, 10000)

    return () => {
      subscription.unsubscribe()
      clearTimeout(timeout)
    }
  }, [navigate, oauthError])

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center p-6">
      {error ? (
        <div className="w-full max-w-sm text-center space-y-4">
          <p className="text-sm text-red-600 bg-red-50 rounded-lg py-2 px-3">{error}</p>
          <Link to="/login" className="block text-sm text-primary hover:text-primary-dark">
            로그인으로 돌아가기
          </Link>
        </div>
      ) : (
        <p className="text-slate-500">로그인 중…</p>
      )}
    </div>
  )
}
