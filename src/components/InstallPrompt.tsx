import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Botón discreto para instalar el bingo como app en el celular. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHelp, setShowIosHelp] = useState(false)
  const [installed, setInstalled] = useState(isStandalone())

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setInstalled(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed) return null
  const ios = isIos()
  if (!deferred && !ios) return null

  const install = async () => {
    if (deferred) {
      await deferred.prompt()
      await deferred.userChoice.catch(() => null)
      setDeferred(null)
    } else {
      setShowIosHelp((v) => !v)
    }
  }

  return (
    <div className="mt-6 text-center">
      <button onClick={install} className="btn-soft px-5 py-2 text-sm">
        📲 Instalar el bingo en mi celular
      </button>
      {showIosHelp && (
        <p className="mx-auto mt-3 max-w-xs animate-fade-up rounded-2xl bg-white/85 px-4 py-3 text-sm text-cocoa shadow-sm">
          En Safari toca el botón <strong>Compartir</strong> (el cuadrito con flecha) y luego <strong>Agregar a inicio</strong>.
        </p>
      )}
    </div>
  )
}
