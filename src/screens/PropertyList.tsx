import { ArrowDownUp, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PropertyCard } from '../components/domain'
import { ConfirmDialog, Segmented, Toast, useIsDesktop, useToast } from '../components/ui'
import { useSimulations } from '../store/hooks'
import { useStore } from '../store/store'

type Sort = 'date' | 'cashflow' | 'rendement'
type Filter = 'tous' | 'nu' | 'meuble'

const SORT_LABEL: Record<Sort, string> = { date: 'date', cashflow: 'cash-flow', rendement: 'rendement net-net' }
const NEXT_SORT: Record<Sort, Sort> = { date: 'cashflow', cashflow: 'rendement', rendement: 'date' }

export function PropertyList() {
  const { data, duplicateProperty, deleteProperty } = useStore()
  const sims = useSimulations()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('tous')
  const [sort, setSort] = useState<Sort>('date')
  const [toDelete, setToDelete] = useState<string | null>(null)
  const [toast, showToast] = useToast()
  const desktop = useIsDesktop()

  const list = useMemo(() => {
    const query = q.trim().toLowerCase()
    return data.properties
      .filter((p) => !query || `${p.name} ${p.city}`.toLowerCase().includes(query))
      .filter((p) => filter === 'tous' || p.rentalType === filter || p.rentalType === 'deux')
      .sort((a, b) => {
        if (sort === 'date') return b.updatedAt - a.updatedAt
        const sa = sims.get(a.id)!.selected
        const sb = sims.get(b.id)!.selected
        return sort === 'cashflow' ? sb.monthlyCashflow - sa.monthlyCashflow : sb.netNetYield - sa.netNetYield
      })
  }, [data.properties, q, filter, sort, sims])

  const deleting = data.properties.find((p) => p.id === toDelete)

  return (
    <div className="page list-page" data-testid="property-list">
      <div className="row-between" style={{ alignItems: desktop ? 'center' : 'baseline' }}>
        <h1 className="page-title">Biens</h1>
        <span className="small muted" style={{ flex: desktop ? 1 : undefined }}>{data.properties.length} bien{data.properties.length > 1 ? 's' : ''}</span>
        {desktop && <Link to="/biens/nouveau" className="btn btn-primary btn-pill" data-testid="simulate-btn"><Plus size={16} aria-hidden />Simuler un bien</Link>}
      </div>
      <div className="list-filters">
      <div className="control">
        <Search size={18} style={{ color: 'var(--text-muted)' }} aria-hidden />
        <input aria-label="Rechercher un bien" placeholder="Rechercher un bien…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div>
        <Segmented<Filter> label="Type de location" style={{ flex: 1 }} value={filter} onChange={setFilter} options={[{ value: 'tous', label: 'Tous' }, { value: 'nu', label: 'Nu' }, { value: 'meuble', label: 'Meublé' }]} />
        <button
          type="button"
          className="btn btn-secondary btn-lg"
          style={{ padding: 0, width: 52, flex: 'none' }}
          aria-label={`Trier par ${SORT_LABEL[NEXT_SORT[sort]]} (actuellement : ${SORT_LABEL[sort]})`}
          title={`Tri : ${SORT_LABEL[sort]}`}
          onClick={() => {
            setSort(NEXT_SORT[sort])
            showToast(`Tri par ${SORT_LABEL[NEXT_SORT[sort]]}`)
          }}
        >
          <ArrowDownUp size={18} />
        </button>
      </div>
      </div>

      {list.length === 0 ? (
        <div className="card" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="small muted">{data.properties.length === 0 ? 'Aucun bien simulé pour l\'instant.' : 'Aucun bien ne correspond.'}</span>
        </div>
      ) : (
        <div className="list-grid">
          {list.map((p) => (
            <PropertyCard
              key={p.id}
              p={p}
              sim={sims.get(p.id)!}
              onDuplicate={() => {
                duplicateProperty(p.id)
                showToast('Bien dupliqué')
              }}
              onDelete={() => setToDelete(p.id)}
            />
          ))}
        </div>
      )}

      {!desktop && (
        <Link to="/biens/nouveau" className="btn btn-primary btn-lg fab" style={{ borderRadius: 999 }} data-testid="simulate-btn">
          <Plus size={18} aria-hidden />Simuler un bien
        </Link>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Supprimer ce bien ?"
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteProperty(toDelete)
          setToDelete(null)
          showToast('Bien supprimé')
        }}
      >
        « {deleting?.name} » sera supprimé de cet appareil.
      </ConfirmDialog>
      <Toast message={toast} />
    </div>
  )
}
