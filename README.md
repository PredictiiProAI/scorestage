# ScoreStage

Platformă universală (PWA) de jurizare live și management de competiții: sport, dans, acrobatică, gimnastică, talente.

## Rute
- `/admin` — competiții, criterii, praguri, premii speciale, juriu, participanți (import/export CSV/XLSX/ODS)
- `/desk` — masa tehnică: intrarea curentă, progres juriu, alerte, rezultate, departajări
- `/judge` — tableta arbitrului (cod competiție + loc + PIN, check-in, semnătură, notare offline)
- `/e/[slug]` — pagina publică a evenimentului (ordine, rezultate publicate, PDF)
- `/e/[slug]/screen` — afișaj TV/broadcast

## Configurare
1. Rulează `supabase/migrations/001_scorestage_init.sql` în Supabase → SQL Editor (idempotent).
2. Variabile de mediu (`.env.local` local, sau în Vercel):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (doar server)
   - `ADMIN_SECRET` (acces super-admin la `/admin` și `/desk`)
   - `GEMINI_API_KEY` (opțional — importul de regulament cu AI din `/admin`)
   - `GEMINI_MODEL` (opțional — ex. `gemini-2.0-flash`; implicit se încearcă automat modelele disponibile)
3. `npm install && npm run dev`

Organizatorii pot intra și cu `organizer_code`-ul competiției lor.
