import { createStore, type StoreApi } from 'zustand'
import type { EstadoPunto } from '../types'

export interface PersonaDraft {
  id:         string   // UUID local para key de lista
  nombre:     string
  accesorio?: string   // solo en el punto de accesorios
}

export interface RespuestaDraft {
  estado:   EstadoPunto | null   // null = aún sin responder
  personas: PersonaDraft[]
}

/** Los datos del formulario: lo que se guarda en el borrador del dispositivo. */
export interface SeguridadAlimentariaDatos {
  local_id:   string | null
  fecha:      string
  respuestas: Record<string, RespuestaDraft>   // key = puntoKey (único en todo el catálogo)
}

interface SeguridadAlimentariaAcciones {
  setLocalId:    (id: string) => void
  setFecha:      (fecha: string) => void
  setEstado:     (puntoKey: string, estado: EstadoPunto) => void
  addPersona:    (puntoKey: string, nombre: string, accesorio?: string) => void
  removePersona: (puntoKey: string, personaId: string) => void
  reset:      () => void
  loadFromDB: (data: { local_id: string; fecha: string; respuestas: Record<string, RespuestaDraft> }) => void
}

export type SeguridadAlimentariaState = SeguridadAlimentariaDatos & SeguridadAlimentariaAcciones

const hoy = () => new Date().toISOString().slice(0, 10)

function respuestaVacia(): RespuestaDraft {
  return { estado: null, personas: [] }
}

/** Formulario vacío, con la fecha de hoy. */
export function seguridadInicial(): SeguridadAlimentariaDatos {
  return { local_id: null, fecha: hoy(), respuestas: {} }
}

/** Para useBorrador. La fecha no cuenta para decidir si está vacío. */
export const BORRADOR_SEGURIDAD = {
  datos:     (s: SeguridadAlimentariaDatos): SeguridadAlimentariaDatos =>
    ({ local_id: s.local_id, fecha: s.fecha, respuestas: s.respuestas }),
  estaVacio: (d: SeguridadAlimentariaDatos) => !d.local_id && Object.keys(d.respuestas).length === 0,
  vacio:     seguridadInicial,
}

/** Store de una evaluación de Seguridad Alimentaria: uno para la nueva y otro por cada edición. */
export function crearSeguridadAlimentariaStore(): StoreApi<SeguridadAlimentariaState> {
  return createStore<SeguridadAlimentariaState>()((set) => ({
    ...seguridadInicial(),

    setLocalId: (id)    => set({ local_id: id }),
    setFecha:   (fecha) => set({ fecha }),

    // Al marcar un estado distinto de NO_CUMPLE se descartan las personas ya registradas
    // (solo tienen sentido cuando el punto no cumple).
    setEstado: (puntoKey, estado) =>
      set((s) => ({
        respuestas: {
          ...s.respuestas,
          [puntoKey]: {
            estado,
            personas: estado === 'NO_CUMPLE' ? (s.respuestas[puntoKey]?.personas ?? []) : [],
          },
        },
      })),

    addPersona: (puntoKey, nombre, accesorio) =>
      set((s) => {
        const actual = s.respuestas[puntoKey] ?? respuestaVacia()
        return {
          respuestas: {
            ...s.respuestas,
            [puntoKey]: { ...actual, personas: [...actual.personas, { id: crypto.randomUUID(), nombre, accesorio }] },
          },
        }
      }),

    removePersona: (puntoKey, personaId) =>
      set((s) => {
        const actual = s.respuestas[puntoKey]
        if (!actual) return s
        return {
          respuestas: {
            ...s.respuestas,
            [puntoKey]: { ...actual, personas: actual.personas.filter((p) => p.id !== personaId) },
          },
        }
      }),

    reset: () => set(seguridadInicial()),

    loadFromDB: (data) => set(data),
  }))
}

/** Store de la evaluación nueva: se guarda como borrador en el dispositivo. */
export const seguridadNuevaStore = crearSeguridadAlimentariaStore()
