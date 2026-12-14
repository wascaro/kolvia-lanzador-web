# kolvia-lanzador-web

Frontend del **Lanzador de servicios** de Kolvia (Next.js 16 + React 19, desplegado en Vercel).
El backend (Supabase: base de datos, RLS, Edge Functions de acceso) está en `kolvia-lanzador-api`.

## Requisitos
- Node 20+ y un proyecto Supabase con las migraciones y funciones de `kolvia-lanzador-api` aplicadas.

## Variables de entorno
Copia `.env.example` a `.env.local`:

| Variable | Qué es |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave `anon` (pública). **Nunca** pongas aquí la `service_role`. |

## Desarrollo
```bash
npm install
npm run dev        # http://localhost:3000
npm run lint && npx tsc --noEmit
node --experimental-strip-types --test src/lib/dominio.test.ts
```

## Despliegue en Vercel
1. Importa este repositorio en Vercel (framework Next.js, sin cambios).
2. Define las dos variables de entorno de arriba (Production y Preview).
3. En Supabase, agrega el dominio de Vercel y `https://www.kolvia.com.co` a `ALLOWED_ORIGINS` de las Edge Functions.

## Pantallas
`/login` (celular + código de 4 dígitos, sin SMS) · `/lanzar` · `/servicios` · `/reporte` (usuario: el suyo; admin: el del grupo) · `/gestion` (admin y super).

## Prueba de extremo a extremo con backend simulado
`e2e/mock_e2e.py` recorre login, lanzar, servicios, reporte, gestión y super admin contra un Supabase simulado
(Playwright en Python). Requiere `npm run build && npm start -- -p 3100` con `NEXT_PUBLIC_SUPABASE_URL=https://mock.supabase.test`.
No sustituye una prueba contra un Supabase real.
