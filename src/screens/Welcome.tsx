import { go } from '../lib/router'
import { Bottle, BowIcon, Duck, Heart, Pacifier, Star, Teddy } from '../components/Decorations'
import { InstallPrompt } from '../components/InstallPrompt'

export function Welcome() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-xl flex-col items-center justify-center text-center">
      <div className="relative mb-2 flex items-end justify-center gap-3 sm:gap-6">
        <Bottle size={34} className="mb-3 animate-float" style={{ animationDelay: '-2s' }} />
        <Teddy size={118} className="animate-float-slow drop-shadow-sm" />
        <Duck size={66} className="mb-1 animate-float" style={{ animationDelay: '-4s' }} />
      </div>

      <div className="animate-fade-up">
        <div className="flex items-center justify-center gap-2 text-gold-500">
          <Star size={14} /> <Heart size={14} /> <Star size={14} />
        </div>
        <h1 className="mt-3 font-display text-[2.35rem] font-bold leading-tight text-cocoa sm:text-6xl">
          <span className="inline-flex items-center gap-2">
            <BowIcon size={38} className="hidden sm:inline" />
            <span>
              <span aria-hidden>🎀 </span>¡BINGO BABY SHOWER!<span aria-hidden> 🎀</span>
            </span>
            <BowIcon size={38} className="hidden sm:inline" />
          </span>
        </h1>
        <div className="gold-divider my-5" />
        <p className="mx-auto max-w-md text-lg text-cocoa-soft sm:text-xl">
          ¡La diversión está por comenzar! Prepárate para jugar y disfrutar este día tan especial.
        </p>
      </div>

      <div className="mt-10 grid w-full max-w-md gap-4 animate-fade-up" style={{ animationDelay: '0.15s' }}>
        <button onClick={() => go('player')} className="group card-surface flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-soft active:scale-[0.98]">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-blush-200 transition group-hover:rotate-[-4deg]">
            <Duck size={48} />
          </span>
          <span>
            <span className="block font-display text-2xl font-bold text-rose-600">SOY JUGADOR</span>
            <span className="block text-sm text-cocoa-soft">Escribe tu nombre y recibe tu cartón</span>
          </span>
        </button>
        <button onClick={() => go('admin')} className="group card-surface flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-soft active:scale-[0.98]">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gold-200 transition group-hover:rotate-[4deg]">
            <Pacifier size={44} />
          </span>
          <span>
            <span className="block font-display text-2xl font-bold text-gold-600">SOY ADMINISTRADOR</span>
            <span className="block text-sm text-cocoa-soft">Controla la tómbola y canta los números</span>
          </span>
        </button>
      </div>

      <InstallPrompt />
    </div>
  )
}
