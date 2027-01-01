-- Budgetplaner — Ausbaustufe 1
-- Tabellen aus Abschnitt 5 der Spezifikation, Row Level Security nach dem
-- Muster auth.uid() = nutzer_id auf jeder Tabelle.

create extension if not exists "pgcrypto";

-- Gemeinsame Funktion, um aktualisiert_am bei jedem UPDATE zu setzen.
create or replace function public.set_aktualisiert_am()
returns trigger
language plpgsql
as $$
begin
  new.aktualisiert_am = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- konten
-- ---------------------------------------------------------------------------
create table public.konten (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  name text not null,
  startsaldo numeric not null default 0,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger konten_aktualisiert_am
  before update on public.konten
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- kategorien
-- ---------------------------------------------------------------------------
create table public.kategorien (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  name text not null,
  gruppe text,
  art text not null check (art in ('variabel', 'fix', 'sparen', 'einnahme')),
  aktiv boolean not null default true,
  sortierung integer not null default 0,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger kategorien_aktualisiert_am
  before update on public.kategorien
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- ruecklagen (muss vor buchungen stehen, da buchungen.ruecklage_id referenziert)
-- ---------------------------------------------------------------------------
create table public.ruecklagen (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  name text not null,
  monatliche_zufuehrung numeric not null default 0,
  zielbetrag numeric,
  kategorie_id uuid references public.kategorien (id) on delete set null,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger ruecklagen_aktualisiert_am
  before update on public.ruecklagen
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- buchungen
-- ---------------------------------------------------------------------------
create table public.buchungen (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  datum date not null default current_date,
  betrag numeric not null,
  kategorie_id uuid references public.kategorien (id) on delete restrict,
  konto_id uuid references public.konten (id) on delete restrict,
  ruecklage_id uuid references public.ruecklagen (id) on delete restrict,
  status text not null default 'ist' check (status in ('ist', 'geplant')),
  quelle text not null default 'manuell' check (quelle in ('manuell', 'fixkosten')),
  art text not null check (art in ('ausgabe', 'einnahme', 'einlage', 'entnahme')),
  notiz text,
  stichwoerter text[] not null default '{}',
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger buchungen_aktualisiert_am
  before update on public.buchungen
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- fixkosten
-- ---------------------------------------------------------------------------
create table public.fixkosten (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  name text not null,
  kategorie_id uuid references public.kategorien (id) on delete restrict,
  rhythmus text not null check (
    rhythmus in ('monatlich', 'vierteljaehrlich', 'halbjaehrlich', 'jaehrlich')
  ),
  naechste_faelligkeit date,
  laeuft_von text check (laeuft_von ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  laeuft_bis text check (laeuft_bis ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  gesamtbetrag numeric,
  aktiv boolean not null default true,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger fixkosten_aktualisiert_am
  before update on public.fixkosten
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- fixbetraege (zeitlich gültige Beträge je Fixkostensatz)
-- ---------------------------------------------------------------------------
create table public.fixbetraege (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  fixkosten_id uuid not null references public.fixkosten (id) on delete cascade,
  gueltig_ab text not null check (gueltig_ab ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  betrag numeric not null,
  bemerkung text,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now(),
  unique (fixkosten_id, gueltig_ab)
);

create trigger fixbetraege_aktualisiert_am
  before update on public.fixbetraege
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- budgets
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  monat text not null check (monat ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  kategorie_id uuid not null references public.kategorien (id) on delete restrict,
  betrag numeric not null,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now(),
  unique (monat, kategorie_id)
);

create trigger budgets_aktualisiert_am
  before update on public.budgets
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- sparziele
-- ---------------------------------------------------------------------------
create table public.sparziele (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  name text not null,
  zielbetrag numeric not null,
  zieldatum date,
  konto_id uuid references public.konten (id) on delete set null,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now()
);

create trigger sparziele_aktualisiert_am
  before update on public.sparziele
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- vermoegen
-- ---------------------------------------------------------------------------
create table public.vermoegen (
  id uuid primary key default gen_random_uuid(),
  nutzer_id uuid not null references auth.users (id) default auth.uid(),
  monat text not null check (monat ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  position text not null,
  wert numeric not null,
  erstellt_am timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now(),
  unique (nutzer_id, monat, position)
);

create trigger vermoegen_aktualisiert_am
  before update on public.vermoegen
  for each row execute function public.set_aktualisiert_am();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Auf jeder Tabelle: RLS aktivieren und je eine Policy für select, insert,
-- update und delete nach dem Muster auth.uid() = nutzer_id. Ohne diese
-- Policies sind die Daten öffentlich lesbar.
-- ---------------------------------------------------------------------------
do $$
declare
  tabelle text;
begin
  foreach tabelle in array array[
    'konten', 'kategorien', 'ruecklagen', 'buchungen', 'fixkosten',
    'fixbetraege', 'budgets', 'sparziele', 'vermoegen'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tabelle);

    execute format(
      'create policy %I on public.%I for select using (auth.uid() = nutzer_id);',
      tabelle || '_select', tabelle
    );
    execute format(
      'create policy %I on public.%I for insert with check (auth.uid() = nutzer_id);',
      tabelle || '_insert', tabelle
    );
    execute format(
      'create policy %I on public.%I for update using (auth.uid() = nutzer_id) with check (auth.uid() = nutzer_id);',
      tabelle || '_update', tabelle
    );
    execute format(
      'create policy %I on public.%I for delete using (auth.uid() = nutzer_id);',
      tabelle || '_delete', tabelle
    );
  end loop;
end $$;
