import { useEffect, useState } from 'react'
import { DecorBackground } from './components/Decorations'
import { isConfigured, supabase } from './lib/supabase'
import { Welcome } from './screens/Welcome'
import { PlayerScreen } from './screens/PlayerScreen'
import { AdminScreen } from './screens/AdminScreen'
import { NotConfigured } from './screens/NotConfigured'
import { go, readRoute, type Route } from './lib/router'

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute)

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Si este celular ya tiene un cartón en la partida actual, entra directo a él.
  useEffect(() => {
    if (!isConfigured || readRoute() !== 'home') return
    let token: string | null = null
    try { token = localStorage.getItem('bsb.device-token') } catch { /* sin almacenamiento */ }
    if (!token) return
    supabase.rpc('get_my_player', { p_token: token }).then(({ data }) => {
      if (data && readRoute() === 'home') go('player')
    })
  }, [])

  if (!isConfigured) return <NotConfigured />

  return (
    <>
      <DecorBackground density={route === 'home' ? 'normal' : 'light'} />
      <main key={route} className="screen-in mx-auto min-h-dvh w-full px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
        {route === 'home' && <Welcome />}
        {route === 'player' && <PlayerScreen />}
        {route === 'admin' && <AdminScreen />}
      </main>
    </>
  )
}
