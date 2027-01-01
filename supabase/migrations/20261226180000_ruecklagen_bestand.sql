-- Budgetplaner — Rücklagentöpfe: Feld "Bestand heute"
--
-- Einmalig im Supabase SQL Editor ausführen, bevor der neue Code hochgeladen
-- wird. Ergänzt zwei Spalten, vorhandene Daten bleiben unverändert. Mehrfaches
-- Ausführen schadet nicht. Die Row Level Security der Tabelle gilt weiter.
--
-- anfangsbestand: Geld im Topf, ab dem die App weiterzählt.
-- bestand_ab: Tag, an dem dieser Bestand eingetragen wurde. Leer heißt: wie
--             bisher ab dem Anlegen des Topfs zählen.
alter table public.ruecklagen
  add column if not exists anfangsbestand numeric not null default 0,
  add column if not exists bestand_ab date;

-- Damit die App die neuen Spalten sofort kennt.
notify pgrst, 'reload schema';
