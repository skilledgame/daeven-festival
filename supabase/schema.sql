-- Dæven: forhåndsreservasjoner
-- Lim inn alt i Supabase > SQL Editor > New query, og trykk Run.
-- Trygt å kjøre flere ganger.

create table if not exists public.reservasjoner (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fornavn          text not null,
  etternavn        text not null,
  epost            text not null,
  mobil            text,
  fodselsdato      date,
  antall           int  not null default 1 check (antall between 1 and 4),
  russegruppe      text,
  godtatt_vilkar   boolean not null check (godtatt_vilkar),
  markedsforing    boolean not null default false,
  opprettet        timestamptz not null default now(),
  unique (user_id)
);

-- Sikkerhet: hver bruker ser og endrer bare sin egen reservasjon.
-- Dere selv ser alt i Supabase-dashbordet (Table Editor).
alter table public.reservasjoner enable row level security;

drop policy if exists "egen reservasjon: lese" on public.reservasjoner;
create policy "egen reservasjon: lese"
  on public.reservasjoner for select
  using (auth.uid() = user_id);

drop policy if exists "egen reservasjon: opprette" on public.reservasjoner;
create policy "egen reservasjon: opprette"
  on public.reservasjoner for insert
  with check (auth.uid() = user_id);

drop policy if exists "egen reservasjon: endre" on public.reservasjoner;
create policy "egen reservasjon: endre"
  on public.reservasjoner for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Når noen lager bruker med e-post på billettsiden, sendes skjemaet med
-- registreringen. Denne lagrer det som en reservasjon med en gang,
-- også før brukeren har bekreftet e-posten sin.
create or replace function public.reservasjon_ved_registrering()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare m jsonb := new.raw_user_meta_data;
begin
  if m ? 'fornavn' then
    insert into public.reservasjoner
      (user_id, fornavn, etternavn, epost, mobil, fodselsdato, antall, russegruppe, godtatt_vilkar, markedsforing)
    values (
      new.id,
      m->>'fornavn',
      m->>'etternavn',
      new.email,
      nullif(m->>'mobil', ''),
      nullif(m->>'fodselsdato', '')::date,
      coalesce(nullif(m->>'antall', '')::int, 1),
      nullif(m->>'russegruppe', ''),
      coalesce((m->>'godtatt_vilkar')::boolean, false),
      coalesce((m->>'markedsforing')::boolean, false)
    )
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists reservasjon_ved_registrering on auth.users;
create trigger reservasjon_ved_registrering
  after insert on auth.users
  for each row execute function public.reservasjon_ved_registrering();
