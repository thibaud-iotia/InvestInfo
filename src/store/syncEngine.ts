import type { AppData, Profile, Property, Settings } from '../lib/types'

/** A property as stored in the cloud. */
export interface RemoteProperty {
  id: string
  data: Property | null
  updated_at_ms: number
  deleted: boolean
}

export interface RemoteState {
  settings: Settings
  profile: Profile
  updated_at_ms: number
}

export interface Conflict {
  id: string
  name: string
  local: Property
  remote: Property
}

export interface SyncPlan {
  /** Next local data (without conflicting items changed). */
  next: AppData
  pushProperties: RemoteProperty[]
  pushState: RemoteState | null
  conflicts: Conflict[]
}

/**
 * Pure merge between local data and the cloud.
 * - A side "changed" when its timestamp is newer than the last sync.
 * - Changed on one side only: that side wins. Changed on both sides with different content: conflict.
 * - Profile and settings: last write wins.
 */
export function planSync(local: AppData, remoteProps: RemoteProperty[], remoteState: RemoteState | null): SyncPlan {
  const since = local.sync.lastSyncedAt ?? -1
  const remoteById = new Map(remoteProps.map((r) => [r.id, r]))
  const localById = new Map(local.properties.map((p) => [p.id, p]))
  const deleted = new Set(local.sync.deletedIds)
  const ids = new Set<string>([...remoteById.keys(), ...localById.keys(), ...deleted])

  const nextProps: Property[] = []
  const push: RemoteProperty[] = []
  const conflicts: Conflict[] = []

  for (const id of ids) {
    const l = localById.get(id)
    const r = remoteById.get(id)
    const locallyDeleted = deleted.has(id)

    if (locallyDeleted) {
      if (r && !r.deleted) {
        // Remote edited after our last sync while we deleted it: keep remote.
        if (r.updated_at_ms > since && since >= 0) nextProps.push(r.data!)
        else push.push({ id, data: null, updated_at_ms: Date.now(), deleted: true })
      }
      continue
    }

    if (l && !r) {
      nextProps.push(l)
      push.push({ id, data: l, updated_at_ms: l.updatedAt, deleted: false })
      continue
    }
    if (!l && r) {
      if (!r.deleted && r.data) nextProps.push(r.data)
      continue
    }
    if (!l || !r) continue

    const lChanged = l.updatedAt > since
    const rChanged = r.updated_at_ms > since
    if (r.deleted) {
      if (lChanged && since >= 0) {
        nextProps.push(l)
        push.push({ id, data: l, updated_at_ms: l.updatedAt, deleted: false })
      }
      continue
    }
    const same = JSON.stringify(l) === JSON.stringify(r.data)
    if (same) {
      nextProps.push(l)
    } else if (lChanged && rChanged && since >= 0) {
      nextProps.push(l)
      conflicts.push({ id, name: l.name, local: l, remote: r.data! })
    } else if (l.updatedAt >= r.updated_at_ms) {
      nextProps.push(l)
      push.push({ id, data: l, updated_at_ms: l.updatedAt, deleted: false })
    } else {
      nextProps.push(r.data!)
    }
  }

  let settings = local.settings
  let profile = local.profile
  let stateUpdatedAt = local.sync.stateUpdatedAt
  let pushState: RemoteState | null = null
  if (remoteState && remoteState.updated_at_ms > local.sync.stateUpdatedAt) {
    // Keep the device's theme: it is a per-device preference.
    settings = { ...remoteState.settings, theme: local.settings.theme }
    profile = remoteState.profile
    stateUpdatedAt = remoteState.updated_at_ms
  } else if (!remoteState || local.sync.stateUpdatedAt > remoteState.updated_at_ms) {
    pushState = { settings, profile, updated_at_ms: local.sync.stateUpdatedAt || Date.now() }
  }

  nextProps.sort((a, b) => b.updatedAt - a.updatedAt)

  return {
    next: {
      ...local,
      settings,
      profile,
      properties: nextProps,
      sync: { ...local.sync, stateUpdatedAt, deletedIds: [], lastSyncedAt: local.sync.lastSyncedAt },
    },
    pushProperties: push,
    pushState,
    conflicts,
  }
}
