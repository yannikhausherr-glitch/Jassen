-- Jass: Schema für Supabase
-- Im Supabase Dashboard → SQL Editor einfügen und ausführen.

create table if not exists public.rooms (
  code        text primary key,
  state       jsonb       not null,
  version     integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Zugriffsrechte für die App (anon = ohne Login). Neuere Supabase-Projekte vergeben
-- diese nicht mehr automatisch für per SQL erstellte Tabellen.
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.rooms to anon, authenticated;

-- Row Level Security: Jeder mit dem Raum-Code darf lesen/schreiben (kein Login nötig).
alter table public.rooms enable row level security;

drop policy if exists "rooms_select" on public.rooms;
drop policy if exists "rooms_insert" on public.rooms;
drop policy if exists "rooms_update" on public.rooms;

create policy "rooms_select" on public.rooms for select to anon, authenticated using (true);
create policy "rooms_insert" on public.rooms for insert to anon, authenticated with check (true);
create policy "rooms_update" on public.rooms for update to anon, authenticated using (true) with check (true);

-- Realtime aktivieren, damit alle Spieler Änderungen sofort sehen
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end $$;

-- Optional: alte Räume (älter als 2 Tage) aufräumen
create or replace function public.cleanup_old_rooms() returns void
language sql security definer as $$
  delete from public.rooms where updated_at < now() - interval '2 days';
$$;
