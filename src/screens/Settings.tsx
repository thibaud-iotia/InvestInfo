import { ChevronDown, ChevronRight, CloudCheck, CloudAlert, CloudOff, Download, RefreshCw, Trash2, Upload, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog, NumberField, Segmented, Toast, useToast } from '../components/ui'
import { APP_VERSION, FISCAL_RULES_YEAR } from '../lib/defaults'
import { eur, pctValue } from '../lib/format'
import type { Settings as S, Theme } from '../lib/types'
import { useAccount } from '../store/account'
import { normalize } from '../store/storage'
import { useStore } from '../store/store'

export function timeAgo(ms: number | null): string {
  if (!ms) return 'jamais'
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 60) return "à l'instant"
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return `il y a ${Math.round(h / 24)} j`
}

function initials(email: string): string {
  return email.slice(0, 2).toUpperCase()
}

export function AccountRow() {
  const acc = useAccount()
  const { data } = useStore()
  if (!acc.session) {
    return (
      <Link to="/compte" className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, color: 'inherit', fontWeight: 400 }} data-testid="account-row">
        <div style={{ width: 48, height: 48, flex: 'none', borderRadius: '50%', background: 'var(--surface-inset)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}><UserRound size={22} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ font: '700 15px var(--font-body)', color: 'var(--text-heading)' }}>Créer un compte ou se connecter</div>
          <div className="xs">Facultatif : retrouvez vos données sur tous vos appareils.</div>
        </div>
        <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
      </Link>
    )
  }
  const StatusIcon = acc.status === 'error' ? CloudAlert : acc.status === 'offline' ? CloudOff : CloudCheck
  const statusText =
    acc.status === 'syncing' ? 'Synchronisation…' : acc.status === 'error' ? 'Erreur de synchro' : acc.status === 'offline' ? 'Hors ligne' : `Synchronisé · ${timeAgo(data.sync.lastSyncedAt)}`
  return (
    <Link to="/compte/gestion" className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, color: 'inherit', fontWeight: 400 }} data-testid="account-row">
      <div style={{ width: 48, height: 48, flex: 'none', borderRadius: '50%', background: 'var(--grad-brand)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '700 16px var(--font-display)' }}>{initials(acc.email ?? '?')}</div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ font: '700 15px var(--font-body)', color: 'var(--text-heading)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{acc.email}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
          <StatusIcon size={14} style={{ color: acc.status === 'error' ? 'var(--red-600)' : 'var(--green-500)' }} aria-hidden />
          {statusText}
        </span>
      </div>
      <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
    </Link>
  )
}

interface DefaultRow {
  key: string
  label: string
  value: (s: S) => string
  fields: { k: keyof S; label: string; unit: string; decimals?: number }[]
}

const DEFAULT_ROWS: DefaultRow[] = [
  { key: 'notaire', label: 'Frais de notaire (ancien · neuf)', value: (s) => `${pctValue(s.notaryOld)} · ${pctValue(s.notaryNew)}`, fields: [{ k: 'notaryOld', label: 'Ancien', unit: '%', decimals: 2 }, { k: 'notaryNew', label: 'Neuf', unit: '%', decimals: 2 }] },
  { key: 'vacance', label: 'Vacance locative', value: (s) => `${String(s.vacancyMonths).replace('.', ',')} mois/an`, fields: [{ k: 'vacancyMonths', label: 'Vacance', unit: 'mois/an', decimals: 1 }] },
  { key: 'gestion', label: 'Gestion · GLI', value: (s) => `${pctValue(s.managementPct)} · ${pctValue(s.gliPct)}`, fields: [{ k: 'managementPct', label: 'Gestion locative', unit: '% loyers', decimals: 1 }, { k: 'gliPct', label: 'GLI', unit: '% loyers', decimals: 1 }] },
  { key: 'credit', label: 'Crédit', value: (s) => `${pctValue(s.loanRate)} · ${s.loanYears} ans`, fields: [{ k: 'loanRate', label: 'Taux nominal', unit: '%', decimals: 2 }, { k: 'loanYears', label: 'Durée', unit: 'ans' }, { k: 'insuranceRate', label: 'Assurance emprunteur', unit: '% / an', decimals: 2 }] },
  { key: 'decote', label: 'Loyers retenus par la banque', value: (s) => `${s.bankRentRetention} %`, fields: [{ k: 'bankRentRetention', label: 'Part des loyers retenue', unit: '%' }] },
  { key: 'rav', label: 'Seuils de reste à vivre', value: (s) => `${eur(s.minLivingSingle)} · ${eur(s.minLivingCouple)}`, fields: [{ k: 'minLivingSingle', label: 'Personne seule', unit: '€/mois' }, { k: 'minLivingCouple', label: 'Couple', unit: '€/mois' }, { k: 'minLivingPerChild', label: 'Par enfant', unit: '€/mois' }] },
]

export function Settings() {
  const { data, updateSettings, replaceAll, clearAll } = useStore()
  const acc = useAccount()
  const s = data.settings
  const [open, setOpen] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [toast, showToast] = useToast()
  const fileRef = useRef<HTMLInputElement>(null)

  const exportJson = () => {
    const payload = { version: data.version, settings: data.settings, profile: data.profile, properties: data.properties }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `investinfo-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast('Export téléchargé')
  }

  const importJson = async (file: File) => {
    try {
      const parsed = normalize(JSON.parse(await file.text()))
      // Imported data counts as a fresh local change so it reaches the cloud.
      const now = Date.now()
      replaceAll({
        ...parsed,
        properties: parsed.properties.map((p) => ({ ...p, updatedAt: now })),
        sync: { ...data.sync, stateUpdatedAt: now, deletedIds: data.properties.filter((p) => !parsed.properties.some((q) => q.id === p.id)).map((p) => p.id) },
      })
      showToast(`Import réussi : ${parsed.properties.length} bien(s)`)
    } catch (e) {
      showToast(`Import impossible : ${(e as Error).message}`)
    }
  }

  return (
    <div className="page" data-testid="settings">
      <h1 className="page-title">Réglages</h1>
      <div className="settings-grid">
      <div className="settings-block">
      <span className="eyebrow">Compte</span>
      <AccountRow />

      <span className="eyebrow" style={{ marginTop: 4 }}>Apparence</span>
      <Segmented<Theme> label="Apparence" value={s.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'clair', label: 'Clair' }, { value: 'sombre', label: 'Sombre' }, { value: 'auto', label: 'Auto' }]} />

      </div>
      <div className="settings-block settings-defaults">
      <span className="eyebrow">Valeurs par défaut</span>
      <div className="list-card">
        {DEFAULT_ROWS.map((row) => {
          const isOpen = open === row.key
          return (
            <div key={row.key} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <button type="button" className="list-row" style={{ borderBottom: 0 }} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : row.key)}>
                <span className="grow">{row.label}</span>
                <span className="value num">{row.value(s)}</span>
                {isOpen ? <ChevronDown size={16} style={{ color: 'var(--text-muted)' }} /> : <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />}
              </button>
              {isOpen && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0 14px' }}>
                  {row.fields.map((f) => (
                    <NumberField key={f.k} label={f.label} unit={f.unit} decimals={f.decimals ?? 0} compact value={s[f.k] as number} onChange={(v) => updateSettings({ [f.k]: v } as Partial<S>)} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <span className="xs muted">S'appliquent aux nouveaux biens simulés.</span>

      </div>
      <div className="settings-block">
      <span className="eyebrow">Données</span>
      <div className="list-card">
        <button type="button" className="list-row" onClick={exportJson} data-testid="export-btn"><Download aria-hidden /><span className="grow">Exporter mes données (JSON)</span></button>
        <button type="button" className="list-row" onClick={() => fileRef.current?.click()}><Upload aria-hidden /><span className="grow">Importer un fichier</span></button>
        {acc.session && (
          <button type="button" className="list-row" onClick={() => void acc.syncNow()}><RefreshCw aria-hidden /><span className="grow">Synchroniser maintenant</span></button>
        )}
        <button type="button" className="list-row danger" onClick={() => setConfirmClear(true)}><Trash2 aria-hidden /><span className="grow">Tout effacer</span></button>
      </div>
      </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="import-input"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void importJson(f)
          e.target.value = ''
        }}
      />

      <span className="xs muted" style={{ textAlign: 'center', marginTop: 4, lineHeight: 1.5 }}>
        InvestInfo {APP_VERSION} · règles fiscales {FISCAL_RULES_YEAR}
        <br />
        Outil indicatif, ne remplace pas un conseil.
      </span>

      <ConfirmDialog
        open={confirmClear}
        title="Tout effacer ?"
        confirmLabel="Tout effacer"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll()
          setConfirmClear(false)
          showToast('Données effacées')
        }}
      >
        Profil, biens et réglages seront supprimés de cet appareil. Cette action est irréversible.
        {acc.session && ' Les données en ligne restent sur votre compte.'}
      </ConfirmDialog>
      <Toast message={toast} />
    </div>
  )
}
