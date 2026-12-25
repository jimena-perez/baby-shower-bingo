export type Route = 'home' | 'player' | 'admin'

export function readRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '')
  if (h.startsWith('jugador')) return 'player'
  if (h.startsWith('admin')) return 'admin'
  return 'home'
}

export function go(route: Route) {
  window.location.hash = route === 'home' ? '/' : route === 'player' ? '/jugador' : '/admin'
}
