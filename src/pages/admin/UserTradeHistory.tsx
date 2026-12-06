/**
 * Admin → User detail → Trade History.
 * Lets the admin add closed (or open) trades to one user's history by hand,
 * and see / remove the trades already on that user's account.
 */
import { useState, useEffect, useCallback } from 'react'
import { TrendingUp, TrendingDown, Plus, Loader2, Trash2, Check, LineChart } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { AssetLogo } from '@/components/ui/AssetLogo'

interface Trade {
  id:               string
  symbol:           string
  pair:             string
  name:             string
  category:         string
  flagEmoji?:       string | null
  direction:        'CALL' | 'PUT'
  amount:           number
  payoutMultiplier: number
  openTime:         string
  durationLabel:    string
  status:           'OPEN' | 'WON' | 'LOST'
  profit:           number | null
}

// Assets offered in the picker. symbol/pair/name match what the trade screen stores.
const ASSETS = [
  { symbol: 'BTCUSDT',  pair: 'BTC/USDT',  name: 'Bitcoin',        category: 'crypto' },
  { symbol: 'ETHUSDT',  pair: 'ETH/USDT',  name: 'Ethereum',       category: 'crypto' },
  { symbol: 'BNBUSDT',  pair: 'BNB/USDT',  name: 'BNB',            category: 'crypto' },
  { symbol: 'SOLUSDT',  pair: 'SOL/USDT',  name: 'Solana',         category: 'crypto' },
  { symbol: 'XRPUSDT',  pair: 'XRP/USDT',  name: 'XRP',            category: 'crypto' },
  { symbol: 'ADAUSDT',  pair: 'ADA/USDT',  name: 'Cardano',        category: 'crypto' },
  { symbol: 'DOGEUSDT', pair: 'DOGE/USDT', name: 'Dogecoin',       category: 'crypto' },
  { symbol: 'DOTUSDT',  pair: 'DOT/USDT',  name: 'Polkadot',       category: 'crypto' },
  { symbol: 'EURUSD',   pair: 'EUR/USD',   name: 'Euro / US Dollar',             category: 'forex' },
  { symbol: 'GBPUSD',   pair: 'GBP/USD',   name: 'British Pound / US Dollar',    category: 'forex' },
  { symbol: 'USDJPY',   pair: 'USD/JPY',   name: 'US Dollar / Japanese Yen',     category: 'forex' },
  { symbol: 'AUDUSD',   pair: 'AUD/USD',   name: 'Australian Dollar / US Dollar', category: 'forex' },
  { symbol: 'AAPL',     pair: 'AAPL',      name: 'Apple',          category: 'stock' },
  { symbol: 'TSLA',     pair: 'TSLA',      name: 'Tesla',          category: 'stock' },
  { symbol: 'NVDA',     pair: 'NVDA',      name: 'NVIDIA',         category: 'stock' },
  { symbol: 'MSFT',     pair: 'MSFT',      name: 'Microsoft',      category: 'stock' },
  { symbol: 'AMZN',     pair: 'AMZN',      name: 'Amazon',         category: 'stock' },
  { symbol: 'XAUUSD',   pair: 'XAU/USD',   name: 'Gold',           category: 'commodity' },
  { symbol: 'XAGUSD',   pair: 'XAG/USD',   name: 'Silver',         category: 'commodity' },
  { symbol: 'WTIUSD',   pair: 'WTI/USD',   name: 'Crude Oil (WTI)', category: 'commodity' },
] as const

const DURATIONS = [
  { sec: 60,     label: '1 minute' },
  { sec: 300,    label: '5 minutes' },
  { sec: 900,    label: '15 minutes' },
  { sec: 1800,   label: '30 minutes' },
  { sec: 3600,   label: '1 hour' },
  { sec: 14400,  label: '4 hours' },
  { sec: 86400,  label: '1 day' },
]

const fmtUSD  = (n: number) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtWhen = (d: string) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
function nowLocalInput() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const card: React.CSSProperties = { background: 'hsl(222 60% 5%)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, overflow: 'hidden', marginBottom: 20 }
const label: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 600, color: 'hsl(240 5% 55%)', letterSpacing: '0.05em', marginBottom: 6 }
const input: React.CSSProperties = {
  width: '100%', height: 40, padding: '0 12px', borderRadius: 9, fontSize: 13,
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
  color: 'hsl(40 6% 92%)', outline: 'none',
}
const toggle = (active: boolean, color: string): React.CSSProperties => ({
  flex: 1, height: 40, borderRadius: 9, cursor: 'pointer', fontSize: 12, fontWeight: 700,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: active ? `${color}1f` : 'rgba(255,255,255,0.03)',
  border: `1px solid ${active ? `${color}66` : 'rgba(255,255,255,0.08)'}`,
  color: active ? color : 'hsl(240 5% 55%)',
})

export function UserTradeHistory({ userId, onChanged }: { userId: string; onChanged: () => void }) {
  const [trades,  setTrades]  = useState<Trade[]>([])
  const [loading, setLoading] = useState(true)

  // Form
  const [assetIdx,  setAssetIdx]  = useState(0)
  const [direction, setDirection] = useState<'CALL' | 'PUT'>('CALL')
  const [result,    setResult]    = useState<'WON' | 'LOST'>('WON')
  const [amount,    setAmount]    = useState('')
  const [profit,    setProfit]    = useState('')
  const [when,      setWhen]      = useState(nowLocalInput())
  const [duration,  setDuration]  = useState(300)
  const [applyBalance, setApplyBalance] = useState(true)
  const [saving,    setSaving]    = useState(false)
  const [msg,       setMsg]       = useState('')
  const [err,       setErr]       = useState('')
  const [removingId, setRemovingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await adminApi.get<{ success: boolean; data: Trade[] }>(`/admin/trades?userId=${encodeURIComponent(userId)}&status=all&limit=200`)
      setTrades(res.data ?? [])
    } catch { /* keep previous list */ }
    finally { setLoading(false) }
  }, [userId])

  useEffect(() => { load() }, [load])

  const amt = Number(amount) || 0
  const defaultProfit = result === 'WON' ? +(amt * 0.85).toFixed(2) : amt
  const profitAbs = profit !== '' ? Math.abs(Number(profit) || 0) : defaultProfit
  const signed = result === 'WON' ? profitAbs : -profitAbs

  async function add() {
    setErr(''); setMsg('')
    if (!(amt > 0)) { setErr('Enter an amount greater than 0.'); return }
    if (!when)      { setErr('Pick the date and time of the trade.'); return }
    const a = ASSETS[assetIdx]
    setSaving(true)
    try {
      await adminApi.post('/admin/trades', {
        userId,
        symbol: a.symbol, pair: a.pair, name: a.name, category: a.category,
        direction, status: result,
        amount: amt, payoutMultiplier: 1.85,
        openPrice: 0,
        profit: profitAbs,
        openTime: new Date(when).toISOString(),
        durationSec: duration,
        applyBalance,
      })
      setMsg(`Added ${result === 'WON' ? 'winning' : 'losing'} ${a.pair} trade (${signed >= 0 ? '+' : '−'}${fmtUSD(Math.abs(signed))}).`)
      setAmount(''); setProfit('')
      await load()
      if (applyBalance) onChanged()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to add trade.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(t: Trade) {
    if (!window.confirm(`Remove this ${t.pair} trade from the user's history? The user's balance will be adjusted back.`)) return
    setRemovingId(t.id); setErr(''); setMsg('')
    try {
      await adminApi.delete(`/admin/trades/${t.id}?applyBalance=true`)
      await load()
      onChanged()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to remove trade.')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <LineChart size={15} style={{ color: '#a78bfa' }} />
        <p style={{ fontSize: 14, fontWeight: 700, color: 'hsl(40 6% 90%)' }}>Trade History</p>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'hsl(240 5% 45%)' }}>Add trades to this user's history manually</span>
      </div>

      {/* ── Add form ── */}
      <div style={{ padding: '18px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 12 }}>
          <div>
            <span style={label}>ASSET</span>
            <select style={{ ...input, cursor: 'pointer' }} value={assetIdx} onChange={e => setAssetIdx(Number(e.target.value))}>
              {(['crypto', 'forex', 'stock', 'commodity'] as const).map(cat => (
                <optgroup key={cat} label={cat[0].toUpperCase() + cat.slice(1)}>
                  {ASSETS.map((a, i) => a.category === cat && <option key={a.symbol} value={i}>{a.pair} — {a.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <span style={label}>DIRECTION</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={() => setDirection('CALL')} style={toggle(direction === 'CALL', '#4ade80')}><TrendingUp size={13} /> Buy / Call</button>
              <button type="button" onClick={() => setDirection('PUT')}  style={toggle(direction === 'PUT',  '#f87171')}><TrendingDown size={13} /> Sell / Put</button>
            </div>
          </div>
          <div>
            <span style={label}>RESULT</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={() => setResult('WON')}  style={toggle(result === 'WON',  '#4ade80')}>Won</button>
              <button type="button" onClick={() => setResult('LOST')} style={toggle(result === 'LOST', '#f87171')}>Lost</button>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
          <div>
            <span style={label}>AMOUNT (STAKE)</span>
            <input style={input} type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="100.00" />
          </div>
          <div>
            <span style={label}>{result === 'WON' ? 'PROFIT' : 'LOSS'}</span>
            <input style={input} type="number" min="0" step="0.01" value={profit} onChange={e => setProfit(e.target.value)}
              placeholder={amt > 0 ? defaultProfit.toFixed(2) : result === 'WON' ? 'Auto: 85% of stake' : 'Auto: full stake'} />
          </div>
          <div>
            <span style={label}>DATE &amp; TIME</span>
            <input style={{ ...input, colorScheme: 'dark' }} type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
          </div>
          <div>
            <span style={label}>DURATION</span>
            <select style={{ ...input, cursor: 'pointer' }} value={duration} onChange={e => setDuration(Number(e.target.value))}>
              {DURATIONS.map(d => <option key={d.sec} value={d.sec}>{d.label}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'hsl(240 5% 65%)', cursor: 'pointer' }}>
            <input type="checkbox" checked={applyBalance} onChange={e => setApplyBalance(e.target.checked)} />
            Apply result to balance
            {amt > 0 && (
              <span style={{ fontWeight: 700, color: !applyBalance ? 'hsl(240 5% 45%)' : signed >= 0 ? '#4ade80' : '#f87171' }}>
                ({applyBalance ? `${signed >= 0 ? '+' : '−'}${fmtUSD(Math.abs(signed))}` : 'history only'})
              </span>
            )}
          </label>
          <button onClick={add} disabled={saving}
            style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px', borderRadius: 10, border: 'none',
              background: saving ? 'rgba(255,255,255,0.06)' : 'linear-gradient(135deg, #8b5cf6, #7c3aed)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: saving ? 'default' : 'pointer' }}>
            {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={14} />}
            Add to History
          </button>
        </div>

        {msg && <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#4ade80', marginTop: 12 }}><Check size={13} /> {msg}</p>}
        {err && <p style={{ fontSize: 12, color: '#f87171', marginTop: 12 }}>{err}</p>}
      </div>

      {/* ── List ── */}
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '1.5rem 20px' }}>
          <Loader2 size={14} style={{ color: '#a78bfa', animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 13, color: 'hsl(240 5% 50%)' }}>Loading trades…</span>
        </div>
      ) : trades.length === 0 ? (
        <p style={{ padding: '2rem', textAlign: 'center', fontSize: 13, color: 'hsl(240 5% 44%)' }}>No trades yet. Add one above.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.025)' }}>
                {['ASSET', 'DIRECTION', 'STAKE', 'RESULT', 'P/L', 'DATE', ''].map(h => (
                  <th key={h} style={{ padding: '9px 16px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: 'hsl(240 5% 42%)', letterSpacing: '0.07em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trades.map(t => {
                const sc = t.status === 'WON' ? '#4ade80' : t.status === 'LOST' ? '#f87171' : '#a78bfa'
                const pl = t.profit ?? 0
                return (
                  <tr key={t.id} style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <AssetLogo symbol={t.symbol} category={t.category as any} flagEmoji={t.flagEmoji ?? undefined} size={26} />
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 700, color: 'hsl(40 6% 90%)' }}>{t.pair}</p>
                          <p style={{ fontSize: 11, color: 'hsl(240 5% 48%)' }}>{t.durationLabel}</p>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 12, fontWeight: 700, color: t.direction === 'CALL' ? '#4ade80' : '#f87171' }}>
                      {t.direction === 'CALL' ? 'BUY' : 'SELL'}
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 13, color: 'hsl(40 6% 85%)' }}>{fmtUSD(t.amount)}</td>
                    <td style={{ padding: '10px 16px' }}>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 6, background: `${sc}1f`, color: sc }}>{t.status}</span>
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 700, color: t.status === 'OPEN' ? 'hsl(240 5% 50%)' : pl >= 0 ? '#4ade80' : '#f87171', whiteSpace: 'nowrap' }}>
                      {t.status === 'OPEN' ? '—' : `${pl >= 0 ? '+' : '−'}${fmtUSD(Math.abs(pl))}`}
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 11, color: 'hsl(240 5% 48%)', whiteSpace: 'nowrap' }}>{fmtWhen(t.openTime)}</td>
                    <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                      <button onClick={() => remove(t)} disabled={removingId === t.id} title="Remove from history"
                        style={{ display: 'inline-flex', alignItems: 'center', padding: 6, borderRadius: 7, cursor: 'pointer', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.25)', color: '#f87171' }}>
                        {removingId === t.id ? <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Trash2 size={12} />}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
