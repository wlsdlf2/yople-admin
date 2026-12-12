interface KakaoButtonProps {
  onClick: () => void
  disabled?: boolean
  label?: string
}

/** 카카오 디자인 가이드의 노란 로그인 버튼 */
export function KakaoButton({ onClick, disabled, label = '카카오로 로그인' }: KakaoButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="cursor-pointer w-full py-3 rounded-lg bg-[#FEE500] text-black/85 font-medium flex items-center justify-center gap-2 hover:brightness-95 disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 3C6.48 3 2 6.48 2 10.77c0 2.77 1.86 5.2 4.66 6.57-.2.75-.74 2.72-.85 3.14-.13.52.19.51.4.37.17-.11 2.66-1.8 3.73-2.53.67.1 1.36.15 2.06.15 5.52 0 10-3.48 10-7.7S17.52 3 12 3z"
        />
      </svg>
      {label}
    </button>
  )
}
