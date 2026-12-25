import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { BowIcon } from './Decorations'

/** Código QR que lleva al enlace del bingo. */
export function QrImage({ url, size = 260 }: { url: string; size?: number }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#5b4148', light: '#ffffff' } })
      .then(setSvg)
      .catch(() => setSvg(''))
  }, [url])
  return (
    <div
      className="rounded-2xl bg-white p-3 shadow-card"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Código QR para entrar a ${url}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

/** Pantalla completa con el QR, para mostrarla a los invitados. */
export function QrOverlay({ url, onClose }: { url: string; onClose: () => void }) {
  // Se dibuja sobre toda la página, fuera de las tarjetas.
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-cream p-6 text-center animate-fade-up" role="dialog" aria-modal="true">
      <BowIcon size={56} />
      <h2 className="mt-2 font-display text-3xl font-bold sm:text-5xl">¡Bingo Baby Shower!</h2>
      <p className="mt-2 text-lg text-cocoa-soft sm:text-xl">Escanea el código con la cámara de tu celular para jugar</p>
      <div className="my-6">
        <QrImage url={url} size={Math.min(380, Math.round(window.innerWidth * 0.8))} />
      </div>
      <p className="font-mono text-sm text-cocoa-soft">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
      <button className="btn-primary mt-6 px-8 py-4 text-lg" onClick={onClose}>← Volver al panel</button>
    </div>,
    document.body,
  )
}
