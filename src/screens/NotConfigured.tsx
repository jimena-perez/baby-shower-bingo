export function NotConfigured() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center p-6 text-center">
      <div className="card-surface p-8">
        <h1 className="font-display text-3xl font-bold">Falta un paso de configuración</h1>
        <p className="mt-4 text-cocoa-soft">
          Agrega <code className="rounded bg-blush-100 px-1">VITE_SUPABASE_URL</code> y{' '}
          <code className="rounded bg-blush-100 px-1">VITE_SUPABASE_ANON_KEY</code> en las variables de entorno de Vercel
          y vuelve a desplegar. La guía de instalación explica dónde encontrarlas.
        </p>
      </div>
    </main>
  )
}
