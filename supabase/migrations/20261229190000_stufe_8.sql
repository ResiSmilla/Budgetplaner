-- Budgetplaner — Ausbaustufe 8: Auswertung, Vermögen, Sparziele, Gruppen für Töpfe
--
-- Ergänzt nur Spalten, vorhandene Daten bleiben unverändert. Mehrfaches
-- Ausführen schadet nicht. Die Row Level Security der Tabellen gilt weiter.
--
-- ruecklagen.gruppe: Lebensbereich wie bei Kategorien.
-- ruecklagen.zufuehrung_verlauf: ab welchem Monat welche Zuführung galt, als
--   Liste [{"ab": "YYYY-MM", "betrag": 100}]. Nur so stimmt die Auswertung für
--   vergangene Monate noch, wenn sich der Betrag ändert.
-- sparziele.ruecklage_id: Topf, in dem für das Ziel gespart wird. Ohne Topf
--   zählt der von Hand gepflegte stand.
alter table public.ruecklagen
  add column if not exists gruppe text,
  add column if not exists zufuehrung_verlauf jsonb not null default '[]'::jsonb;

alter table public.sparziele
  add column if not exists ruecklage_id uuid references public.ruecklagen (id) on delete set null,
  add column if not exists stand numeric not null default 0;

-- Damit die App die neuen Spalten sofort kennt.
notify pgrst, 'reload schema';
