-- Budgetplaner — Rücklagentöpfe: Buchungstag
--
-- Einmalig im Supabase SQL Editor ausführen. Ergänzt eine Spalte, vorhandene
-- Daten bleiben unverändert. Mehrfaches Ausführen schadet nicht. Die Row Level
-- Security der Tabelle gilt weiter.
--
-- buchungstag: Tag im Monat, an dem die Zuführung in den Topf zählt. In
--   kürzeren Monaten der letzte Tag. Voreinstellung: am 1.
alter table public.ruecklagen
  add column if not exists buchungstag integer not null default 1
  check (buchungstag between 1 and 31);

-- Damit die App die neue Spalte sofort kennt.
notify pgrst, 'reload schema';
