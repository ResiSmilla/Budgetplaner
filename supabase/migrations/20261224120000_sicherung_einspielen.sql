-- Budgetplaner — Ausbaustufe 6: Sicherung einspielen (Abschnitt 8)
--
-- Einmalig im Supabase SQL Editor ausführen. Ändert keine Tabellen und keine
-- vorhandenen Daten, sondern legt nur eine Funktion an.
--
-- Warum eine Datenbankfunktion statt einzelner Aufrufe aus der App: Eine
-- Funktion läuft als eine einzige Transaktion. Schlägt irgendetwas fehl oder
-- bricht die Verbindung ab, bleibt der bisherige Stand vollständig erhalten.
--
-- "security invoker": Die Funktion hat keine Sonderrechte, die Row Level
-- Security gilt unverändert. Alle Zeilen werden der angemeldeten Nutzerin
-- zugeordnet, egal welche nutzer_id in der Datei steht.
create or replace function public.sicherung_einspielen(tabellen jsonb, ersetzen boolean)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- Reihenfolge zum Einfügen: erst die Tabellen, auf die andere verweisen.
  -- Gelöscht wird genau umgekehrt.
  reihenfolge constant text[] := array[
    'konten', 'kategorien', 'ruecklagen', 'fixkosten', 'fixbetraege',
    'budgets', 'buchungen', 'sparziele', 'vermoegen'
  ];
  tabelle text;
  spalten text;
  eingefuegt integer;
  ergebnis jsonb := '{}'::jsonb;
  i integer;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.';
  end if;
  if ersetzen is null then
    raise exception 'Es fehlt die Angabe, ob ersetzt oder ergänzt werden soll.';
  end if;

  foreach tabelle in array reihenfolge loop
    if jsonb_typeof(tabellen -> tabelle) is distinct from 'array' then
      raise exception 'In der Sicherung fehlt die Tabelle "%".', tabelle;
    end if;
  end loop;

  if ersetzen then
    for i in reverse array_length(reihenfolge, 1)..1 loop
      execute format('delete from public.%I where nutzer_id = auth.uid()', reihenfolge[i]);
    end loop;
  end if;

  foreach tabelle in array reihenfolge loop
    -- Nur Spalten übernehmen, die es in Datei und Tabelle gibt. So bleiben
    -- alte Sicherungen lesbar, wenn später Spalten hinzukommen.
    select string_agg(format('%I', a.attname), ', ' order by a.attnum)
      into spalten
      from pg_catalog.pg_attribute a
     where a.attrelid = format('public.%I', tabelle)::regclass
       and a.attnum > 0
       and not a.attisdropped
       and a.attname <> 'nutzer_id'
       and exists (
         select 1 from jsonb_array_elements(tabellen -> tabelle) zeile
          where zeile ? a.attname::text
       );

    eingefuegt := 0;
    if spalten is not null then
      -- "on conflict do nothing": Vorhandene Einträge bleiben unverändert.
      execute format(
        'insert into public.%1$I (nutzer_id, %2$s)
         select auth.uid(), %2$s
           from jsonb_populate_recordset(null::public.%1$I, $1)
         on conflict do nothing',
        tabelle, spalten
      ) using tabellen -> tabelle;
      get diagnostics eingefuegt = row_count;
    end if;

    -- Beim Ersetzen muss jede Zeile ankommen, sonst alles zurücknehmen.
    if ersetzen and eingefuegt <> jsonb_array_length(tabellen -> tabelle) then
      raise exception 'Tabelle "%" ließ sich nicht vollständig einspielen.', tabelle;
    end if;

    ergebnis := ergebnis || jsonb_build_object(tabelle, eingefuegt);
  end loop;

  return ergebnis;
end;
$$;

revoke execute on function public.sicherung_einspielen(jsonb, boolean) from public, anon;
grant execute on function public.sicherung_einspielen(jsonb, boolean) to authenticated;
