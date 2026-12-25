import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatBetrag, monatsname } from '../logik/format'

const ganzeEuro = (wert) => `${Math.round(wert).toLocaleString('de-DE')} €`

// Runde Achsenwerte (…, -5.000, 0, 5.000, …), die Null ist immer dabei.
function achsenwerte(zeilen) {
  const min = Math.min(0, ...zeilen.map((z) => z.saldo))
  const max = Math.max(0, ...zeilen.map((z) => z.saldo))
  const roh = (max - min || 100) / 4
  const zehner = 10 ** Math.floor(Math.log10(roh))
  const schritt = [1, 2, 5, 10].map((f) => f * zehner).find((s) => s >= roh)
  const werte = []
  for (let i = Math.floor(min / schritt); i <= Math.ceil(max / schritt); i++) werte.push(i * schritt)
  return werte
}

function Hinweisfeld({ active, payload }) {
  if (!active || !payload?.length) return null
  const { monat, saldo } = payload[0].payload
  return (
    <div className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow">
      <div className="text-slate-600">
        Ende {monatsname(monat)} {monat.slice(0, 4)}
      </div>
      <div className="font-semibold text-slate-900">{formatBetrag(saldo)}</div>
    </div>
  )
}

export function PrognoseDiagramm({ zeilen, tiefpunkt }) {
  const werte = achsenwerte(zeilen)
  const stelle = zeilen.indexOf(tiefpunkt) / (zeilen.length - 1)
  const anker = stelle < 0.2 ? 'start' : stelle > 0.8 ? 'end' : 'middle'

  return (
    <div className="h-72 w-full" role="img" aria-label="Verlauf des Kontostands, Werte in der Tabelle unten">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={zeilen} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="monat"
            tickFormatter={(m) => `${m.slice(5)}/${m.slice(2, 4)}`}
            minTickGap={24}
            tick={{ fontSize: 12, fill: '#475569' }}
            stroke="#94a3b8"
          />
          <YAxis
            width={76}
            tickFormatter={ganzeEuro}
            tick={{ fontSize: 12, fill: '#475569' }}
            axisLine={false}
            tickLine={false}
            padding={{ bottom: 28 }}
            ticks={werte}
            domain={[werte[0], werte.at(-1)]}
          />
          <ReferenceLine y={0} stroke="#475569" />
          <Tooltip content={<Hinweisfeld />} cursor={{ stroke: '#94a3b8' }} />
          <Line
            dataKey="saldo"
            type="linear"
            stroke="#1d4ed8"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
          <ReferenceDot
            x={tiefpunkt.monat}
            y={tiefpunkt.saldo}
            r={6}
            fill={tiefpunkt.saldo < 0 ? '#b91c1c' : '#1d4ed8'}
            stroke="#ffffff"
            strokeWidth={2}
            label={({ viewBox }) => (
              <text
                x={viewBox.x + viewBox.width / 2}
                y={viewBox.y + viewBox.height + 16}
                textAnchor={anker}
                fontSize={12}
                fontWeight={600}
                fill="#0f172a"
              >
                Tiefpunkt {ganzeEuro(tiefpunkt.saldo)}
              </text>
            )}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
