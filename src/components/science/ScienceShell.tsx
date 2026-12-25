import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useEscapeLayer } from '../../utils/escape'
import { clearScienceStorage, saveSciencePrefs, useSciencePrefs } from '../../utils/scienceProgress'
import NarrationProvider from './narration/NarrationProvider'
import NarrationDock from './narration/NarrationDock'

interface ScienceShellProps {
  backTo: string
  backLabel: string
  eyebrow: string
  pageTitle: string
  children: ReactNode
}

export default function ScienceShell({ backTo, backLabel, eyebrow, pageTitle, children }: ScienceShellProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const prefs = useSciencePrefs()

  const goBack = useCallback(() => {
    navigate(backTo)
  }, [navigate, backTo])
  useEscapeLayer(true, goBack, 0)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [location.pathname])

  useEffect(() => {
    const prev = document.title
    document.title = `${pageTitle} · 科普专栏 · 太阳系探索`
    return () => {
      document.title = prev
    }
  }, [pageTitle])

  const toggleTheme = () => {
    saveSciencePrefs({ theme: prefs.theme === 'observatory' ? 'picturebook' : 'observatory' })
  }

  const handleClear = () => {
    if (window.confirm('确定清除这台设备上保存的科普专栏进度、集章记录和主题偏好设置吗？')) {
      clearScienceStorage()
    }
  }

  return (
    <NarrationProvider key={location.pathname}>
      <div className={`science-shell science-theme--${prefs.theme}`} ref={scrollRef}>
      <header className="sci-topbar">
        <div className="sci-topbar-inner">
          <Link to={backTo} className="sci-back-link">
            {backLabel}
          </Link>
          <div className="sci-brand-tag" aria-label="科普专栏">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="sci-crosshair-icon">
              <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <path d="M12 1v6M12 17v6M1 12h6M17 12h6" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            <span>{eyebrow}</span>
          </div>
          <button type="button" className="sci-theme-toggle" onClick={toggleTheme} aria-label="切换科普页面主题">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              {prefs.theme === 'observatory' ? (
                <>
                  <circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <path d="M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              )}
            </svg>
            <span>{prefs.theme === 'observatory' ? '切到明亮绘本' : '切到深空观测站'}</span>
          </button>
        </div>
      </header>

      <div className="sci-container">{children}</div>

      <footer className="sci-footer">
        <p>
          科普专栏不设账号、不上传任何信息，进度和代号只保存在这台设备的浏览器里。所有太阳系与天体画面在未注明时均为帮助理解的简化示意模型。
        </p>
        <button type="button" className="sci-link-btn" onClick={handleClear}>
          清除本机科普记录与设置
        </button>
      </footer>
      <NarrationDock />
      </div>
    </NarrationProvider>
  )
}
