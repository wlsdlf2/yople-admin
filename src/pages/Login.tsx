import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { discardPendingKakaoSession, fetchUserProfile, signInWithKakao } from '../lib/auth'
import { KakaoButton } from '../components/KakaoButton'

interface LoginLocationState {
  /** 카카오 신규 가입을 취소하고 온 기존 회원: 로그인 후 카카오 연결 안내 */
  kakaoLinkHint?: boolean
}

export default function Login() {
  const navigate = useNavigate()
  const kakaoLinkHint = !!(useLocation().state as LoginLocationState | null)?.kakaoLinkHint
  const [email, setEmail] = useState(() => localStorage.getItem('savedEmail') ?? '')
  const [password, setPassword] = useState('')
  const [rememberEmail, setRememberEmail] = useState(() => !!localStorage.getItem('savedEmail'))
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      // 정리 실패는 로그인을 막지 않음 (설정의 연결 오류 안내가 대비책)
      await discardPendingKakaoSession().catch(() => {})
      const { data, error: err } = await supabase.auth.signInWithPassword({ email, password })
      if (err) {
        setError(err.message === 'Invalid login credentials' ? '이메일 또는 비밀번호를 확인해 주세요.' : err.message)
        return
      }
      // 메일 인증만 하고 가입을 마치지 않은 계정(users 행 없음)은 가입된 계정으로 보지 않음
      const profile = await fetchUserProfile(data.user.id)
      if (!profile) {
        await supabase.auth.signOut()
        setError('이메일 또는 비밀번호를 확인해 주세요.')
        return
      }
      if (rememberEmail) {
        localStorage.setItem('savedEmail', email)
      } else {
        localStorage.removeItem('savedEmail')
      }
      navigate('/dashboard', { replace: true })
    } catch {
      setError('로그인 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  // 카카오 화면에서 뒤로 가기로 돌아오면 bfcache가 '처리 중' 상태를 그대로 복원하므로 초기화
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setLoading(false)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const handleKakao = async () => {
    setError(null)
    setLoading(true)
    const { error: err } = await signInWithKakao()
    if (err) {
      setError('카카오 로그인을 시작하지 못했습니다.')
      setLoading(false)
    }
    // 성공 시 카카오 로그인 페이지로 이동
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-slate-800 text-center mb-6">대시보드 로그인</h1>
        {kakaoLinkHint && (
          <p className="mb-4 text-sm text-slate-700 bg-blue-50 border border-blue-200 rounded-lg py-2 px-3">
            기존 이메일로 로그인한 뒤 <b>설정 → 로그인 연동</b>에서 카카오를 연결해 주세요.
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
              이메일
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-800 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              비밀번호
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-800 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberEmail}
                onChange={(e) => setRememberEmail(e.target.checked)}
                className="rounded border-slate-300"
              />
              아이디 저장
            </label>
            <Link to="/forgot-password" className="text-sm text-primary hover:text-primary-dark">
              비밀번호 찾기
            </Link>
          </div>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg py-2 px-3">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer w-full py-3 rounded-lg bg-primary text-white font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            {loading ? '로그인 중…' : '로그인'}
          </button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          또는
          <div className="h-px flex-1 bg-slate-200" />
        </div>
        <KakaoButton onClick={handleKakao} disabled={loading} />
        <p className="mt-4 text-center text-sm text-slate-500">
          계정이 없으신가요?{' '}
          <Link to="/signup" className="cursor-pointer text-primary hover:text-primary-dark">
            회원가입
          </Link>
        </p>
      </div>
    </div>
  )
}
