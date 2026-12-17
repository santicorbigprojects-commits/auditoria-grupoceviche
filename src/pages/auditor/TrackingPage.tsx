import { useState, useEffect } from 'react'
import { useStore } from 'zustand'
import { supabase } from '../../lib/supabase'
import {
  auditoriaNuevaStore,
  auditoriaVacia,
  datosAuditoria,
  BORRADOR_CALIDAD,
} from '../../store/auditoriaStore'
import { useAuthStore } from '../../store/authStore'
import { useBorrador } from '../../hooks/useBorrador'
import { borrarBorrador } from '../../lib/borrador'
import {
  calcularNotaLocal,
  LOCAL_MAX_SOLO,
  calcularNotaTotal,
  calcularDescuentoRevisionInterna,
  type ObservacionCalculo,
  type ObservacionRI,
  type ConfigRI,
} from '../../lib/calculo'
import type {
  AuMarca, AuLocal, AuConfigSeveridad, AuConfigRI,
  Severidad, AspectoRI, AreaEvidencia,
} from '../../types'
import SeccionLocal from '../../components/auditoria/SeccionLocal'
import SeccionRevisionInterna from '../../components/auditoria/SeccionRevisionInterna'
import PanelNotas from '../../components/auditoria/PanelNotas'
import AvisoBorrador from '../../components/auditoria/AvisoBorrador'

/*
 * Producto y Servicio están en pausa (dic-2026): las auditorías nuevas solo
 * califican Local (sobre 20) y Revisión Interna (resta). Se guardan con
 * nota_producto y nota_servicio en NULL, que es lo que las identifica como
 * auditorías de solo Local (ver esSoloLocal en lib/calculo.ts).
 *
 * Para reactivarlos: recuperar de esta página las secciones de Producto y Servicio
 * tal como estaban antes de la pausa (`git show 761f464:src/pages/auditor/TrackingPage.tsx`)
 * y volver a mostrar sus pestañas en ConfiguracionPage.
 *
 * Lo que se rellena se guarda como borrador en el dispositivo (useBorrador): no se
 * pierde al cambiar de sección, al volver de la cámara ni si el teléfono recarga la página.
 */

const CONFIG_RI_DEFAULT: ConfigRI = { RI_REVISION: 2, RI_ROTULACION: 2, RI_HIGIENE: 3 }

const ASPECTOS_RI: AspectoRI[] = ['RI_REVISION', 'RI_ROTULACION', 'RI_HIGIENE']

function esAspectoRI(area: string): area is AspectoRI {
  return (ASPECTOS_RI as string[]).includes(area)
}

interface Grupo { marca: AuMarca; locales: AuLocal[] }

export default function TrackingPage() {
  const { cut } = useAuthStore()
  const store   = useStore(auditoriaNuevaStore)
  useBorrador(auditoriaNuevaStore, 'calidad', cut, BORRADOR_CALIDAD)

  // Master data
  const [marcas,        setMarcas]        = useState<AuMarca[]>([])
  const [locales,       setLocales]       = useState<AuLocal[]>([])
  const [configSev,     setConfigSev]     = useState<AuConfigSeveridad[]>([])
  const [configRI,      setConfigRI]      = useState<ConfigRI>(CONFIG_RI_DEFAULT)
  const [loadingMaster, setLoadingMaster] = useState(true)

  // Estado de guardado
  const [guardando,    setGuardando]    = useState(false)
  const [guardadoOk,   setGuardadoOk]   = useState(false)
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)

  /* ── Carga inicial ──────────────────────────────────────────────────── */
  useEffect(() => {
    async function load() {
      setLoadingMaster(true)
      const [{ data: m }, { data: l }, { data: s }, { data: ri }] = await Promise.all([
        supabase.from('au_marcas').select('*').order('es_carpeta', { ascending: false }).order('nombre'),
        supabase.from('au_locales').select('*').eq('activo', true).order('nombre'),
        supabase.from('au_config_severidad').select('*'),
        supabase.from('au_config_ri').select('*'),
      ])
      if (m) setMarcas(m)
      if (l) setLocales(l)
      if (s) setConfigSev(s)
      if (ri) {
        const merged = { ...CONFIG_RI_DEFAULT }
        ;(ri as AuConfigRI[]).forEach(r => { merged[r.aspecto] = r.max_descuento })
        setConfigRI(merged)
      }
      setLoadingMaster(false)
    }
    load()
  }, [])

  /* ── Reset de estado de guardado al cambiar local ──────────────────── */
  // Solo al elegir un local: al guardar, el formulario se vacía (local_id pasa a null)
  // y el aviso «Auditoría guardada» tiene que seguir visible.
  useEffect(() => {
    if (!store.local_id) return
    setGuardadoOk(false)
    setErrorGuardar(null)
  }, [store.local_id])

  /* ── Config de severidad → mapa ─────────────────────────────────────── */
  const cfgMap = (() => {
    const m: Record<string, number> = { NINGUNA: 0, LEVE: 0.25, MEDIA: 0.5, GRAVE: 1 }
    configSev.forEach(c => { m[c.severidad] = c.descuento })
    return m as Record<Severidad, number>
  })()

  /* ── Observaciones: solo Local y los aspectos de Revisión Interna ───── */
  // (Producto y Servicio en pausa: si hubiera alguna de esas áreas, no se guarda)
  const observacionesVigentes = store.observaciones.filter(o => o.area === 'LOCAL' || esAspectoRI(o.area))
  const obsLocal: ObservacionCalculo[] = observacionesVigentes
    .filter(o => o.area === 'LOCAL')
    .map(o => ({ area: 'LOCAL' as const, severidad: o.severidad, extrema_modo: o.extrema_modo }))
  const obsRI: ObservacionRI[] = observacionesVigentes
    .filter(o => esAspectoRI(o.area))
    .map(o => ({ aspecto: o.area as AspectoRI, severidad: o.severidad }))

  /* ── Notas en vivo ──────────────────────────────────────────────────── */
  const notaL = calcularNotaLocal(store.localChecklist, obsLocal, cfgMap, LOCAL_MAX_SOLO)
  const descuentoRI = calcularDescuentoRevisionInterna(obsRI, configRI, cfgMap, true)
  const notaT = calcularNotaTotal(null, null, notaL, descuentoRI)

  /* ── Guardar ────────────────────────────────────────────────────────── */
  async function handleGuardar() {
    if (!store.local_id || !cut) return
    setGuardando(true)
    setErrorGuardar(null)

    try {
      // 1. Cabecera — Producto y Servicio en pausa: notas en NULL
      const { data: cab, error: e1 } = await supabase
        .from('au_auditorias')
        .insert({
          local_id:             store.local_id,
          auditor_cut:          cut,
          fecha:                store.fecha,
          mesero_nombre:        null,
          nota_producto:        null,
          nota_servicio:        null,
          nota_local:           +notaL.toFixed(2),
          nota_total:           +notaT.toFixed(2),
          oportunidad_producto: null,
          oportunidad_servicio: null,
          oportunidad_local:    store.oportunidad_local || null,
          ri_revision_conforme:     store.riConforme.RI_REVISION,
          ri_rotulacion_conforme:   store.riConforme.RI_ROTULACION,
          ri_higiene_conforme:      store.riConforme.RI_HIGIENE,
          ri_revision_comentario:   store.riComentario.RI_REVISION   || null,
          ri_rotulacion_comentario: store.riComentario.RI_ROTULACION || null,
          ri_higiene_comentario:    store.riComentario.RI_HIGIENE    || null,
          descuento_ri:         +descuentoRI.toFixed(2),
        })
        .select('id')
        .single()

      if (e1 || !cab) throw e1 ?? new Error('Sin ID de auditoría')
      const aid = cab.id

      // 2. Local checklist
      const { error: e2 } = await supabase.from('au_auditoria_local').insert({
        auditoria_id: aid, ...store.localChecklist,
      })
      if (e2) throw e2

      // 3. Observaciones (batch) — Local y aspectos de Revisión Interna
      if (observacionesVigentes.length > 0) {
        const { error: e3 } = await supabase.from('au_observaciones').insert(
          observacionesVigentes.map(o => ({
            auditoria_id: aid,
            area:         o.area,
            texto:        o.texto,
            severidad:    o.severidad,
            extrema_modo: o.extrema_modo ?? null,
          }))
        )
        if (e3) throw e3
      }

      // 4. Evidencias (batch) — Local y Revisión Interna
      const AREAS_EVIDENCIA: AreaEvidencia[] = ['LOCAL', 'REVISION_INTERNA']
      const evidRows = AREAS_EVIDENCIA.flatMap(area =>
        store.evidencias[area].map(ev => ({ auditoria_id: aid, area, url: ev.url, etiqueta: ev.etiqueta ?? null }))
      )
      if (evidRows.length > 0) {
        const { error: e4 } = await supabase.from('au_evidencias').insert(evidRows)
        if (e4) throw e4
      }

      store.reset()
      borrarBorrador('calidad', cut)
      setGuardadoOk(true)

    } catch (err) {
      console.error(err)
      setErrorGuardar('Error al guardar. Revisa la conexión e intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  /* ── Descartar el borrador: fotos ya subidas incluidas ─────────────── */
  async function descartarBorrador() {
    // Las fotos del borrador ya están en el bucket, pero ninguna auditoría guardada las usa.
    const paths = Object.values(auditoriaNuevaStore.getState().evidencias).flat().map(e => e.path)
    if (paths.length > 0) {
      const { error } = await supabase.storage.from('au-evidencias').remove(paths)
      if (error) console.error('No se pudieron borrar las fotos del borrador', error)
    }
    auditoriaNuevaStore.getState().reset()
    if (cut) borrarBorrador('calidad', cut)
    setGuardadoOk(false)
    setErrorGuardar(null)
  }

  /* ── Grupos para el selector ────────────────────────────────────────── */
  const grupos: Grupo[] = (() => {
    const carpetas  = marcas.filter(m => m.es_carpeta)
    const sueltas   = marcas.filter(m => !m.es_carpeta)
    const result: Grupo[] = []
    carpetas.forEach(m => {
      const ls = locales.filter(l => l.marca_id === m.id)
      if (ls.length) result.push({ marca: m, locales: ls })
    })
    sueltas.forEach(m => {
      const ls = locales.filter(l => l.marca_id === m.id)
      if (ls.length) result.push({ marca: m, locales: ls })
    })
    return result
  })()

  /* ── Render ─────────────────────────────────────────────────────────── */
  if (loadingMaster) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 rounded-full border-4 border-naranja border-t-transparent" />
      </div>
    )
  }

  const fechaLabel = (() => {
    try {
      return new Date(store.fecha + 'T12:00:00').toLocaleDateString('es-ES', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      })
    } catch { return store.fecha }
  })()

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Encabezado */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-navy" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Nueva auditoría
        </h2>
        <p className="text-sm text-navy/40 mt-0.5 capitalize">{fechaLabel}</p>
        {!auditoriaVacia(datosAuditoria(store)) && (
          <AvisoBorrador
            onDescartar={descartarBorrador}
            mensaje="Se borrará todo lo que has rellenado en esta auditoría, fotos incluidas. No se puede deshacer."
          />
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_272px] gap-6 items-start">

        {/* ── Columna izquierda: formulario ─────────────────────────── */}
        <div>
          {/* Selector local + fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-4 mb-6">
            <div>
              <label className="block text-xs font-semibold text-navy/50 uppercase tracking-wide mb-1.5">
                Local
              </label>
              <select
                value={store.local_id ?? ''}
                onChange={e => store.setLocalId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-navy/20 bg-white text-navy text-sm
                           focus:outline-none focus:ring-2 focus:ring-naranja/40 focus:border-naranja transition"
              >
                <option value="">Selecciona un local…</option>
                {grupos.map(g =>
                  g.marca.es_carpeta ? (
                    <optgroup key={g.marca.id} label={g.marca.nombre}>
                      {g.locales.map(l => (
                        <option key={l.id} value={l.id}>{l.nombre}</option>
                      ))}
                    </optgroup>
                  ) : (
                    g.locales.map(l => (
                      <option key={l.id} value={l.id}>{l.nombre}</option>
                    ))
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy/50 uppercase tracking-wide mb-1.5">
                Fecha
              </label>
              <input
                type="date"
                value={store.fecha}
                onChange={e => store.setFecha(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-navy/20 bg-white text-navy text-sm
                           focus:outline-none focus:ring-2 focus:ring-naranja/40 focus:border-naranja transition"
              />
            </div>
          </div>

          {/* Secciones — solo visibles si hay local */}
          {!store.local_id ? (
            <div className="rounded-2xl border-2 border-dashed border-navy/15 p-10 text-center">
              <p className="text-navy/30 text-sm">Selecciona un local para comenzar la auditoría.</p>
            </div>
          ) : (
            <>
              <SeccionLocal />
              <SeccionRevisionInterna />
            </>
          )}

          {errorGuardar && (
            <div className="mt-3 flex items-center gap-2 text-sm text-terranova bg-terranova/10 rounded-xl px-4 py-3">
              <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" clipRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-5.75a.75.75 0 001.5 0v-4a.75.75 0 00-1.5 0v4zm.75 2.5a1 1 0 100-2 1 1 0 000 2z" />
              </svg>
              {errorGuardar}
            </div>
          )}
        </div>

        {/* ── Columna derecha: panel de notas ──────────────────────── */}
        <PanelNotas
          notaP={null}
          notaS={null}
          notaL={notaL}
          descuentoRI={descuentoRI}
          notaT={notaT}
          onGuardar={handleGuardar}
          guardando={guardando}
          guardadoOk={guardadoOk}
          canGuardar={!!store.local_id}
        />
      </div>
    </div>
  )
}
