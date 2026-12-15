-- Codul QR „Rezultate pe telefon” pe ecranul TV: oprit implicit.
-- Se pornește din Administrare → Setări → Ecranul TV, pentru fiecare competiție.
alter table public.competitions add column if not exists screen_qr boolean not null default false;
