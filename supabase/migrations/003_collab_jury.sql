-- Jurizare colaborativă: jurații văd notele celorlalți din categorie și își pot corecta notele anterioare.
-- Oprită implicit; se pornește din Administrare → Setări, pentru fiecare competiție.
alter table public.competitions add column if not exists collab_jury boolean not null default false;
