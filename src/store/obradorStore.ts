import { createStore, type StoreApi } from 'zustand'
import type { Severidad, ExtremaModo, RespuestaObrador } from '../types'

export interface EvidenciaObradorDraft {
  path:        string           // nombre de archivo en el bucket au-evidencias (uuid.jpg)
  url:         string           // URL pública para mostrar
  aspecto_id:  string           // aspecto al que pertenece la foto
}

export interface RespuestaObradorDraft {
  respuesta:   RespuestaObrador | null   // null = aún sin responder
  observacion: string                    // comentario libre del aspecto, no puntúa
}

export interface ObservacionObradorDraft {
  id:            string   // UUID local para key de lista
  aspecto_id:    string
  descripcion:   string
  severidad:     Severidad
  extrema_modo?: ExtremaModo | null
}

/** Los datos del formulario: lo que se guarda en el borrador del dispositivo. */
export interface ObradorDatos {
  obrador_id:               string | null
  fecha:                    string
  respuestas:               Record<string, RespuestaObradorDraft>   // key = aspecto_id
  observaciones:            ObservacionObradorDraft[]
  observaciones_generales:  string
  evidencias:               EvidenciaObradorDraft[]
}

interface ObradorAcciones {
  setObradorId:              (id: string) => void
  setFecha:                  (fecha: string) => void
  setRespuesta:               (aspecto_id: string, respuesta: RespuestaObrador) => void
  setRespuestaObservacion:    (aspecto_id: string, texto: string) => void
  addObservacion:             (obs: Omit<ObservacionObradorDraft, 'id'>) => void
  updateObservacion:          (id: string, patch: Partial<ObservacionObradorDraft>) => void
  removeObservacion:          (id: string) => void
  setObservacionesGenerales:  (texto: string) => void
  addEvidencia:                (ev: EvidenciaObradorDraft) => void
  removeEvidencia:             (path: string) => void
  reset:      () => void
  loadFromDB: (data: {
    obrador_id:              string
    fecha:                   string
    respuestas:              Record<string, RespuestaObradorDraft>
    observaciones:           ObservacionObradorDraft[]
    observaciones_generales: string
    evidencias:              EvidenciaObradorDraft[]
  }) => void
}

export type ObradorState = ObradorDatos & ObradorAcciones

const hoy = () => new Date().toISOString().slice(0, 10)

/** Formulario vacío, con la fecha de hoy. */
export function obradorInicial(): ObradorDatos {
  return {
    obrador_id:              null,
    fecha:                   hoy(),
    respuestas:              {},
    observaciones:           [],
    observaciones_generales: '',
    evidencias:              [],
  }
}

/** Para useBorrador. La fecha no cuenta para decidir si está vacío. */
export const BORRADOR_OBRADOR = {
  datos: (s: ObradorDatos): ObradorDatos => ({
    obrador_id:              s.obrador_id,
    fecha:                   s.fecha,
    respuestas:              s.respuestas,
    observaciones:           s.observaciones,
    observaciones_generales: s.observaciones_generales,
    evidencias:              s.evidencias,
  }),
  estaVacio: (d: ObradorDatos) =>
    !d.obrador_id
    && Object.keys(d.respuestas).length === 0
    && d.observaciones.length === 0
    && !d.observaciones_generales
    && d.evidencias.length === 0,
  vacio: obradorInicial,
}

/** Store de una auditoría de obrador: uno para la nueva y otro por cada edición. */
export function crearObradorStore(): StoreApi<ObradorState> {
  return createStore<ObradorState>()((set) => ({
    ...obradorInicial(),

    setObradorId: (id)    => set({ obrador_id: id }),
    setFecha:     (fecha) => set({ fecha }),

    setRespuesta: (aspecto_id, respuesta) =>
      set((s) => {
        const actual = s.respuestas[aspecto_id] ?? { respuesta: null, observacion: '' }
        return { respuestas: { ...s.respuestas, [aspecto_id]: { ...actual, respuesta } } }
      }),

    setRespuestaObservacion: (aspecto_id, texto) =>
      set((s) => {
        const actual = s.respuestas[aspecto_id] ?? { respuesta: null, observacion: '' }
        return { respuestas: { ...s.respuestas, [aspecto_id]: { ...actual, observacion: texto } } }
      }),

    addObservacion: (obs) =>
      set((s) => ({
        observaciones: [...s.observaciones, { ...obs, id: crypto.randomUUID() }],
      })),

    updateObservacion: (id, patch) =>
      set((s) => ({
        observaciones: s.observaciones.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      })),

    removeObservacion: (id) =>
      set((s) => ({
        observaciones: s.observaciones.filter((o) => o.id !== id),
      })),

    setObservacionesGenerales: (texto) => set({ observaciones_generales: texto }),

    addEvidencia: (ev) =>
      set((s) => ({ evidencias: [...s.evidencias, ev] })),

    removeEvidencia: (path) =>
      set((s) => ({ evidencias: s.evidencias.filter((e) => e.path !== path) })),

    reset: () => set(obradorInicial()),

    loadFromDB: (data) => set(data),
  }))
}

/** Store de la auditoría de obrador nueva: se guarda como borrador en el dispositivo. */
export const obradorNuevaStore = crearObradorStore()
