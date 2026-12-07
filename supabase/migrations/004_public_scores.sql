-- Notele pe pagina publică și pe ecranul TV: oprite implicit (publicul vede doar locul).
-- Se pornesc din Administrare → Setări → Pagina publică, pentru fiecare competiție.
alter table public.competitions add column if not exists public_scores boolean not null default false;
