import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatBetrag, monatsname } from '../logik/format'

const EINNAHMEN = 'var(--color-einnahmen)'
const AUSGABEN = 'var(--color-ausgaben)'

function Hinweisfeld({ active, payload }) {
  if (!active || !payload?.length) return null
  const { monat, einnahmen, ausgaben } = payload[0].payload
  return (
    <div className="rounded-md border border-rand bg-karte px-3 py-2 text-sm text-tinte shadow">
      <div className="text-leise">
        {monatsname(monat)} {monat.slice(0, 4)}
      </div>
      <div>Einnahmen: {formatBetrag(einnahmen)}</div>
      <div>Ausgaben: {formatBetrag(ausgaben)}</div>
      <div className="font-semibold">Übrig: {formatBetrag(einnahmen - ausgaben)}</div>
    </div>
  )
}

export function AuswertungDiagramm({ auswertung }) {
  const daten = auswertung.monate.map((monat, m) => ({
    monat,
    einnahmen: auswertung.einnahmen.werte[m],
    ausgaben: auswertung.ausgaben.werte[m],
  }))
  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Einnahmen und Ausgaben je Monat, Werte in der Tabelle unten"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={daten}
          barGap={2}
          barCategoryGap="25%"
          margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--color-linie)" />
          <XAxis
            dataKey="monat"
            tickFormatter={(m) => monatsname(m).slice(0, 3)}
            interval="preserveStartEnd"
            tick={{ fontSize: 12, fill: 'var(--color-leise)' }}
            stroke="var(--color-rand)"
          />
          <YAxis
            width={64}
            tickFormatter={(w) => `${w.toLocaleString('de-DE')} €`}
            tick={{ fontSize: 12, fill: 'var(--color-leise)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<Hinweisfeld />} cursor={{ fill: 'var(--color-flaeche)' }} />
          <Legend
            verticalAlign="top"
            align="left"
            height={32}
            iconType="square"
            itemSorter={null}
            formatter={(name) => <span className="text-sm text-leise">{name}</span>}
          />
          <Bar
            dataKey="einnahmen"
            name="Einnahmen"
            fill={EINNAHMEN}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
          <Bar
            dataKey="ausgaben"
            name="Ausgaben"
            fill={AUSGABEN}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
