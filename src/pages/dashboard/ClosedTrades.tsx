import { useNavigate } from 'react-router-dom'
import { FileClock, Loader2, Plus, TrendingUp, TrendingDown, Trophy, DollarSign, Layers } from 'lucide-react'
import { useTrades } from '@/hooks/useTrades'

const fmt = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtPrice = (n?: number) => n == null ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: 6 })
const fmtDate = (ms: number) => new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const CARD: React.CSSProperties = { background: 'hsl(222 60% 5%)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '0.875rem' }

export function ClosedTrades() {
  const navigate = useNavigate()
  const { closedList, loaded, error } = useTrades()

  const trades = [...closedList].sort((a, b) => b.expiresAt - a.expiresAt)
  const wins   = trades.filter(t => t.status === 'won').length
  const netPL  = trades.reduce((s, t) => s + (t.profit ?? 0), 0)
  const volume = trades.reduce((s, t) => s + t.amount, 0)

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, color: 'hsl(40 6% 95%)', marginBottom: 3 }}>Trade History</h1>
          <p style={{ fontSize: 13, color: 'hsl(240 5% 55%)' }}>Your trade history and results</p>
        </div>
        <button
          onClick={() => navigate('/dashboard/trade')}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0.55rem 1rem', borderRadius: '0.6rem', background: 'linear-gradient(135deg, #60a5fa 0%, #22d3ee 100%)', color: '#050505', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}
        >
          <Plus size={14} /> New Trade
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        {[
          { label: 'Win Rate',      value: trades.length ? `${Math.round((wins / trades.length) * 100)}% (${wins}/${trades.length})` : '0%', icon: Trophy },
          { label: 'Total Traded',  value: fmt(volume), icon: Layers },
          { label: 'Net Profit',    value: (netPL >= 0 ? '+' : '-') + fmt(Math.abs(netPL)), icon: DollarSign, color: netPL > 0 ? '#4ade80' : netPL < 0 ? '#f87171' : undefined },
        ].map(s => (
          <div key={s.label} style={{ ...CARD, padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
            <div style={{ width: 36, height: 36, borderRadius: '0.6rem', background: 'rgba(96,165,250,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <s.icon size={16} style={{ color: '#60a5fa' }} />
            </div>
            <div>
              <p style={{ fontSize: 11, color: 'hsl(240 5% 50%)', marginBottom: 2 }}>{s.label}</p>
              <p style={{ fontSize: '1.1rem', fontWeight: 700, color: s.color ?? 'hsl(40 6% 92%)' }}>{loaded ? s.value : '—'}</p>
            </div>
          </div>
        ))}
      </div>

      {error && !loaded && <div style={{ ...CARD, padding: '2rem', textAlign: 'center', color: '#f87171', fontSize: 13 }}>{error}</div>}

      {!error && !loaded && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem 0' }}>
          <Loader2 size={28} className="animate-spin" style={{ color: 'hsl(240 5% 40%)' }} />
        </div>
      )}

      {loaded && trades.length === 0 && (
        <div style={{ ...CARD, padding: '3rem', textAlign: 'center' }}>
          <FileClock size={28} style={{ color: 'hsl(240 5% 45%)', margin: '0 auto 0.75rem' }} />
          <p style={{ fontSize: 14, fontWeight: 500, color: 'hsl(40 6% 75%)', marginBottom: 4 }}>No closed trades yet</p>
          <p style={{ fontSize: 12, color: 'hsl(240 5% 50%)' }}>Your finished trades will appear here.</p>
        </div>
      )}

      {loaded && trades.length > 0 && (
        <div className="flex flex-col gap-3">
          {trades.map(t => {
            const won    = t.status === 'won'
            const color  = won ? '#4ade80' : '#f87171'
            const profit = t.profit ?? (won ? t.amount * (t.payoutMultiplier - 1) : -t.amount)
            const Dir    = t.direction === 'CALL' ? TrendingUp : TrendingDown
            return (
              <div key={t.id} style={{ ...CARD, padding: '1rem 1.25rem' }}>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div style={{ width: 36, height: 36, borderRadius: '0.6rem', background: t.direction === 'CALL' ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Dir size={16} style={{ color: t.direction === 'CALL' ? '#4ade80' : '#f87171' }} />
                    </div>
                    <div className="min-w-0">
                      <p style={{ fontSize: 14, fontWeight: 700, color: 'hsl(40 6% 92%)' }} className="truncate">{t.flagEmoji ? `${t.flagEmoji} ` : ''}{t.pair}</p>
                      <p style={{ fontSize: 11, color: 'hsl(240 5% 50%)' }}>{t.direction === 'CALL' ? 'Buy' : 'Sell'} · {t.durationLabel} · {fmtDate(t.expiresAt)}</p>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontSize: 15, fontWeight: 700, color }}>{profit >= 0 ? '+' : '-'}{fmt(Math.abs(profit))}</p>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: won ? 'rgba(74,222,128,0.12)' : 'rgba(248,113,113,0.12)', color }}>{won ? 'WON' : 'LOST'}</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    ['Amount',      fmt(t.amount)],
                    ['Open Price',  fmtPrice(t.openPrice)],
                    ['Close Price', fmtPrice(t.closePrice)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <p style={{ fontSize: 10, color: 'hsl(240 5% 50%)', marginBottom: 2 }}>{k}</p>
                      <p style={{ fontSize: 13, fontWeight: 600, color: 'hsl(40 6% 88%)' }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
