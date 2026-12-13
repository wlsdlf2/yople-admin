import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { createPendingProfile, discardKakaoSignup, fetchUserProfile, hasKakaoIdentity, kakaoNickname } from '../lib/auth'

type Step = 'loading' | 'form' | 'done'

/** 카카오로 처음 로그인했지만 users 행이 없는 사용자의 가입 마무리 */
export default function SignupComplete() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  /** 기존 이메일 회원 여부를 묻는 팝업 (화면 진입 시 먼저 표시) */
  const [showExistingPrompt, setShowExistingPrompt] = useState(true)
  const [promptError, setPromptError] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        navigate('/login', { replace: true })
        return
      }
      const profile = await fetchUserProfile(session.user.id).catch(() => null)
      if (profile) {
        navigate('/dashboard', { replace: true })
        return
      }
      if (!hasKakaoIdentity(session.user)) {
        // 이 화면은 카카오 신규 사용자 전용. 이메일 가입은 /signup 절차를 따름
        await supabase.auth.signOut()
        navigate('/login', { replace: true })
        return
      }
      setUser(session.user)
      setName(kakaoNickname(session.user))
      setStep('form')
    }
    init()
  }, [navigate])

  const handleExistingMember = async () => {
    setPromptError(null)
    setSaving(true)
    const err = await discardKakaoSignup()
    setSaving(false)
    if (err) {
      setPromptError(err)
      return
    }
    navigate('/login', { replace: true, state: { kakaoLinkHint: true } })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError(null)
    setSaving(true)
    const err = await createPendingProfile(user, name)
    setSaving(false)
    if (err) {
      setError(err)
      return
    }
    await supabase.auth.signOut()
    setStep('done')
  }

  if (step === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-500">확인 중…</p>
      </div>
    )
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-800">가입 신청 완료</h1>
          <p className="text-slate-600 text-sm">
            관리자 승인 후 대시보드를 이용할 수 있습니다.
            <br />
            승인 요청을 담당자에게 전달해 주세요.
          </p>
          <Link to="/login" className="block text-sm text-primary hover:text-primary-dark">
            로그인으로 돌아가기
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center p-6">
      {showExistingPrompt && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="existing-prompt-title"
            className="bg-white rounded-xl shadow-lg max-w-sm w-full p-6 space-y-4"
          >
            <h2 id="existing-prompt-title" className="text-lg font-bold text-slate-800">
              이미 이메일로 가입하셨나요?
            </h2>
            {user?.email && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg py-2 px-3">
                {user.email}
              </p>
            )}
            <p className="text-sm text-slate-600">
              이 카카오 계정의 이메일로 가입된 계정이 없습니다. 기존 회원이라면 이메일과 비밀번호로 로그인한 뒤{' '}
              <b>설정 → 로그인 연동</b>에서 카카오를 연결해 주세요.
            </p>
            {promptError && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg py-2 px-3">{promptError}</p>
            )}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleExistingMember}
                disabled={saving}
                className="cursor-pointer w-full py-3 rounded-lg bg-primary text-white font-medium hover:bg-primary-dark disabled:opacity-50"
              >
                {saving ? '처리 중…' : '기존 회원이에요 (이메일로 로그인)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptError(null)
                  setShowExistingPrompt(false)
                }}
                disabled={saving}
                className="cursor-pointer w-full py-3 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50"
              >
                처음이에요, 새로 가입할게요
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="w-full max-w-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 text-center mb-6">카카오로 회원가입</h1>
          <form onSubmit={handleSubmit} className="space-y-4">
            {user?.email && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg py-2 px-3">
                {user.email}
              </p>
            )}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">
                이름
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-800 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg py-2 px-3">{error}</p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer w-full py-3 rounded-lg bg-primary text-white font-medium hover:bg-primary-dark disabled:opacity-50"
            >
              {saving ? '처리 중…' : '가입 신청'}
            </button>
          </form>
          <p className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowExistingPrompt(true)}
              className="cursor-pointer text-sm text-slate-500 underline underline-offset-2 hover:text-slate-700"
            >
              이미 이메일로 가입하셨나요?
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
