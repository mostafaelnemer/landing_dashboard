import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'

// «سلات متروكة» — customers who filled the checkout form on a landing page but did not confirm.
// Data comes from public.abandoned_carts (see supabase/abandoned-carts.sql).

const STATUS = {
  abandoned: { label: 'لم يكمل الطلب', color: '#b45309', bg: '#fef3c7' },
  contacted: { label: 'تم التواصل', color: '#1d4ed8', bg: '#dbeafe' },
  ordered: { label: 'أكمل الطلب', color: '#15803d', bg: '#dcfce7' },
}

const fmtDate = v => {
  try {
    return new Date(v).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })
  } catch { return v }
}
const waLink = phone => {
  const d = String(phone || '').replace(/\D/g, '')
  if (!d) return null
  const intl = d.startsWith('20') ? d : d.startsWith('0') ? `2${d}` : `20${d}`
  return `https://wa.me/${intl}`
}
const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`

export default function AbandonedCarts({ site, notAdmin }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('abandoned')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(100)
  const [attempt, setAttempt] = useState(0)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true); setError('')
    let q = supabase.from('abandoned_carts').select('*').eq('site', site).order('updated_at', { ascending: false }).limit(limit)
    if (filter !== 'all') q = q.eq('status', filter)
    q.then(({ data, error: err }) => {
      if (cancelled) return
      if (err) setError(err.code === '42P01' || /abandoned_carts/.test(err.message || '')
        ? 'الجدول لسه مش موجود. شغّل ملف supabase/abandoned-carts.sql في Supabase → SQL Editor.'
        : 'تعذّر تحميل السلات المتروكة. تأكد من صلاحيات الحساب وأعد المحاولة.')
      else setRows(data || [])
      setLoading(false)
    }).catch(() => { if (!cancelled) { setError('تعذّر الاتصال.'); setLoading(false) } })
    return () => { cancelled = true }
  }, [site, filter, limit, attempt])

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase()
    if (!s) return rows
    return rows.filter(r => [r.name, r.phone, r.gov, r.address, r.items].some(v => String(v || '').toLowerCase().includes(s)))
  }, [rows, search])

  const setStatus = async (row, status) => {
    if (notAdmin) return
    setBusyId(row.id)
    const { error: err } = await supabase.from('abandoned_carts').update({ status, updated_at: new Date().toISOString() }).eq('id', row.id)
    setBusyId(null)
    if (err) { setError('تعذّر حفظ الحالة.'); return }
    setAttempt(a => a + 1)
  }

  const remove = async row => {
    if (notAdmin || !window.confirm(`حذف بيانات ${row.name || row.phone}؟`)) return
    setBusyId(row.id)
    const { error: err } = await supabase.from('abandoned_carts').delete().eq('id', row.id)
    setBusyId(null)
    if (err) { setError('تعذّر الحذف.'); return }
    setAttempt(a => a + 1)
  }

  const exportCsv = () => {
    const head = ['التاريخ', 'الاسم', 'الموبايل', 'المحافظة', 'العنوان', 'الملاحظات', 'العروض', 'الإجمالي', 'الحالة']
    const lines = shown.map(r => [fmtDate(r.updated_at), r.name, r.phone, r.gov, r.address, r.notes, r.items, r.total, STATUS[r.status]?.label || r.status].map(csvCell).join(','))
    const blob = new Blob(['\ufeff' + [head.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `abandoned-carts-${site}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="abandoned-carts">
      <div className="section-head">
        <div>
          <h2>السلات المتروكة</h2>
          <p className="muted small section-description">العملاء اللي كتبوا بياناتهم في صفحة الطلب وما أكدوش الطلب. بيتحدّث تلقائياً وهما بيكتبوا.</p>
        </div>
        <div className="ac-toolbar">
          <button className="btn ghost" onClick={() => setAttempt(a => a + 1)} disabled={loading}>تحديث</button>
          <button className="btn ghost" onClick={exportCsv} disabled={!shown.length}>تحميل Excel (CSV)</button>
        </div>
      </div>

      <div className="ac-filters">
        {[['abandoned', 'لم يكمل الطلب'], ['contacted', 'تم التواصل'], ['ordered', 'أكمل الطلب'], ['all', 'الكل']].map(([k, label]) => (
          <button key={k} className={`btn ${filter === k ? 'primary' : 'ghost'}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
        ))}
        <input className="ac-search" type="search" placeholder="بحث بالاسم أو الموبايل أو العنوان…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {loading ? <p className="muted">جاري التحميل…</p> : !shown.length ? (
        <div className="empty card"><p className="muted">مفيش بيانات هنا لسه.</p></div>
      ) : (
        <div className="ac-list">
          {shown.map(r => {
            const st = STATUS[r.status] || STATUS.abandoned
            const wa = waLink(r.phone)
            return (
              <div key={r.id} className="card ac-card">
                <div className="ac-row-top">
                  <strong>{r.name || '— بدون اسم —'}</strong>
                  <span className="ac-badge" style={{ color: st.color, background: st.bg }}>{st.label}</span>
                </div>
                <div className="ac-contact">
                  {r.phone && <a href={`tel:${r.phone}`} dir="ltr">📞 {r.phone}</a>}
                  {wa && <a href={wa} target="_blank" rel="noreferrer">💬 واتساب</a>}
                </div>
                {(r.gov || r.address) && <p className="small">📍 {[r.gov, r.address].filter(Boolean).join(' — ')}</p>}
                {r.items && <p className="small">🛒 {r.items}</p>}
                {r.total != null && <p className="small">💰 {Number(r.total).toLocaleString('ar-EG')} ج.م</p>}
                {r.notes && <p className="small muted">📝 {r.notes}</p>}
                <div className="ac-row-bottom">
                  <span className="muted small">آخر تحديث: {fmtDate(r.updated_at)}</span>
                  <div className="ac-actions">
                    {r.status !== 'contacted' && r.status !== 'ordered' && <button className="btn ghost" disabled={notAdmin || busyId === r.id} onClick={() => setStatus(r, 'contacted')}>تم التواصل ✓</button>}
                    {r.status === 'contacted' && <button className="btn ghost" disabled={notAdmin || busyId === r.id} onClick={() => setStatus(r, 'abandoned')}>رجّعها</button>}
                    <button className="btn ghost" disabled={notAdmin || busyId === r.id} onClick={() => remove(r)}>حذف</button>
                  </div>
                </div>
              </div>
            )
          })}
          {rows.length >= limit && <button className="btn ghost" onClick={() => setLimit(l => l + 100)}>عرض المزيد</button>}
        </div>
      )}

      <style>{`
        .ac-toolbar,.ac-filters,.ac-actions,.ac-contact{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
        .ac-filters{margin:12px 0}
        .ac-search{flex:1;min-width:200px;padding:8px 12px;border:1px solid #d1d5db;border-radius:10px;font:inherit}
        .ac-list{display:grid;gap:10px}
        .ac-card{padding:14px 16px}
        .ac-card p{margin:6px 0}
        .ac-row-top,.ac-row-bottom{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
        .ac-badge{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px}
        .ac-contact{margin:8px 0}
        .ac-contact a{font-weight:700;text-decoration:none}
      `}</style>
    </div>
  )
}
