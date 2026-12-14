import { useMemo } from 'react'
import { computeCapacity } from '../lib/capacity'
import { simulate, type SimulationResult } from '../lib/simulate'
import type { Property } from '../lib/types'
import { useStore } from './store'

export function useCapacity() {
  const { data } = useStore()
  return useMemo(() => computeCapacity(data.profile, data.settings), [data.profile, data.settings])
}

export function useSimulations(): Map<string, SimulationResult> {
  const { data } = useStore()
  return useMemo(() => {
    const m = new Map<string, SimulationResult>()
    for (const p of data.properties) m.set(p.id, simulate(p, data.settings, data.profile.tmi))
    return m
  }, [data.properties, data.settings, data.profile.tmi])
}

export function useSimulation(p: Property | null | undefined): SimulationResult | null {
  const { data } = useStore()
  return useMemo(() => (p ? simulate(p, data.settings, data.profile.tmi) : null), [p, data.settings, data.profile.tmi])
}
