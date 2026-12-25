# 🎀 Bingo Baby Shower

Bingo multijugador en tiempo real para un baby shower: los invitados entran desde un enlace de WhatsApp, escriben su nombre y reciben un cartón único; el administrador gira la tómbola y todos ven cada número al instante.

- **Frontend:** React + TypeScript + Tailwind CSS (Vite)
- **Base de datos y tiempo real:** Supabase (Postgres + Realtime)
- **Servidor del administrador:** función de Vercel en `api/admin.ts`
- **Publicación:** Vercel

---

## Camino más corto: Vercel + integración de Supabase

1. En <https://vercel.com>, entra con GitHub → **Add New… → Project** → importa este repositorio.
2. Antes de desplegar (o después, en el proyecto → **Storage**), agrega **Supabase** desde el Marketplace de Vercel y conéctalo al proyecto. Vercel crea la base de datos y pone solas las variables de Supabase.
3. En **Settings → Environment Variables** agrega solo `ADMIN_PASSWORD` con la contraseña que elijas.
4. Despliega (o **Redeploy**). La primera vez que entres como administrador, la app crea sola las tablas del bingo.

## Camino manual (unos 20 minutos)

Necesitas tres cuentas gratuitas: **GitHub**, **Supabase** y **Vercel**.

### 1. Crear la base de datos en Supabase

1. Entra a <https://supabase.com>, crea tu cuenta y presiona **New project**.
2. Ponle un nombre (por ejemplo `bingo-baby-shower`), escribe una contraseña para la base de datos (guárdala, aunque no la vas a necesitar aquí) y elige la región **East US**. Presiona **Create new project** y espera uno o dos minutos.
3. En el menú de la izquierda abre **SQL Editor** → **New query**.
4. Abre el archivo [`supabase/schema.sql`](supabase/schema.sql), copia **todo** su contenido, pégalo en el editor y presiona **Run**. Debe aparecer *Success. No rows returned*.
5. Abre **Project Settings** (el engranaje) → **API Keys** y **Data API**. Ten a mano tres datos:
   - **Project URL** (algo como `https://abcd1234.supabase.co`)
   - La clave pública: **anon public** (o **publishable**, si tu proyecto muestra ese nombre)
   - La clave secreta: **service_role** (o **secret**). Esta clave es privada: solo va en Vercel, nunca en el chat ni en el código.

### 2. Subir el código a GitHub

Crea un repositorio **privado** en <https://github.com/new> y sube esta carpeta (en la página del repositorio: **Add file → Upload files**, arrastra todos los archivos y carpetas menos `node_modules` y `dist`, y presiona **Commit changes**).

### 3. Publicar en Vercel

1. Entra a <https://vercel.com> con tu cuenta de GitHub.
2. **Add New… → Project** → elige el repositorio → **Import**.
3. Abre **Environment Variables** y agrega estas cuatro:

| Nombre | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | El Project URL de Supabase |
| `VITE_SUPABASE_ANON_KEY` | La clave pública (anon / publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | La clave secreta (service_role / secret) |
| `ADMIN_PASSWORD` | La contraseña que tú elijas para entrar como administrador |

4. Presiona **Deploy**. Al terminar, Vercel te da el enlace público, por ejemplo `https://bingo-baby-shower.vercel.app`. **Ese es el enlace para WhatsApp.**

> Si cambias una variable después, ve a **Deployments → ⋯ → Redeploy** para que tome el cambio.

### 4. Probarlo antes del evento

1. Abre el enlace en tu celular y en otro teléfono.
2. En uno, toca **Soy administrador** y entra con tu contraseña. Presiona **Iniciar partida** y **Sacar número**.
3. En el otro, toca **Soy jugador**, escribe un nombre y mira cómo llega el número.
4. Al terminar las pruebas, presiona **Empezar con cartones nuevos** para dejar la lista de jugadores vacía para los invitados.
5. Durante el evento, **Reiniciar partida** (siempre visible en el panel) borra los números y las marcas y deja a cada jugador con su mismo cartón, sin registrarse otra vez. Sirve para jugar varias rondas.

> Supabase pausa los proyectos gratuitos que pasan 7 días sin uso. Abre el bingo uno o dos días antes del baby shower para asegurarte de que está activo.

---

## Cómo se juega

**Invitados:** abren el enlace → **Soy jugador** → escriben su nombre → reciben su cartón. Tocan un número para marcarlo y otra vez para desmarcarlo. El botón **↻** quita solo sus propias marcas. Si cierran la página o se les va el internet, al volver encuentran su cartón y sus marcas.

**Administrador:** **Soy administrador** → contraseña → **Iniciar partida** → **Sacar número**. También puede pausar, reanudar, finalizar y abrir una nueva partida. El panel muestra los jugadores conectados, la lista de participantes y el historial por columnas. La tarjeta *Enlace para invitados* tiene un botón para compartirlo por WhatsApp.

La app **no** marca números sola ni anuncia ganadores: cada persona canta bingo según las reglas que diga quien organiza.

### Si un invitado cambia de navegador

WhatsApp a veces abre los enlaces en su propio navegador. Si alguien luego abre el enlace en Safari o Chrome, puede recuperar su cartón: al final de la pantalla del cartón aparece su **código de recuperación**; en el otro navegador toca **Soy jugador → Usa tu código**.

---

## Seguridad

- La contraseña del administrador y la clave secreta de Supabase solo existen en las variables de Vercel. El navegador nunca las recibe.
- Todas las acciones del administrador pasan por `api/admin.ts`, que valida la contraseña y entrega una sesión firmada que dura 12 horas.
- Con la clave pública nadie puede escribir en las tablas. Los jugadores solo usan funciones que validan en el servidor su identificador secreto (guardado en su celular), así que nadie puede tocar el cartón de otra persona.
- La base de datos garantiza: un solo registro por dispositivo, ningún cartón repetido, ningún número repetido y extracciones de una en una aunque se presione el botón varias veces.

## Desarrollo local (opcional)

```bash
npm install
cp .env.example .env.local   # y completa los valores
npm run dev                  # http://localhost:5173 (incluye /api/admin)
npm test                     # pruebas de las reglas del cartón
```

Pruebas de integración contra un Supabase real (local con `npx supabase start` o en la nube):

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
ADMIN_PASSWORD=... APP_URL=http://127.0.0.1:5173 npm run test:integration
```

Prueban 60 registros simultáneos con cartones distintos y válidos, 50 celulares recibiendo cada número en tiempo real, los 75 números sin repetir (incluso con 10 clics a la vez), permisos, marcas, reinicio y recuperación. **Ojo:** esas pruebas crean partidas de prueba; después de correrlas presiona **Nueva partida**.
