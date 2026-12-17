import type { Area, Severidad, ExtremaModo, AspectoRI } from '../types'

/** Nota máxima de una auditoría de calidad. */
export const NOTA_MAX = 20

/** Modelo anterior (Producto + Servicio + Local): 6.6̄ puntos por área. */
export const AREA_MAX = NOTA_MAX / 3

/* ══════════════════════════════════════════════════════════════════════════
   Producto y Servicio en pausa (dic-2026)

   Las auditorías nuevas solo califican Local, que pasa a valer los 20 puntos;
   las observaciones y la Revisión Interna restan lo mismo que antes.
   Una auditoría es del modelo nuevo si se guardó sin nota de Producto ni de
   Servicio (ambas NULL). Las anteriores conservan su nota y, si se editan,
   se recalculan con el modelo de tres áreas.

   Para reactivarlos: recuperar en TrackingPage las secciones de Producto y
   Servicio (`git show 761f464:src/pages/auditor/TrackingPage.tsx`) y volver a
   mostrar sus pestañas en ConfiguracionPage. Las auditorías guardadas en la
   pausa seguirán siendo de solo Local.
══════════════════════════════════════════════════════════════════════════ */

export function esSoloLocal(a: { nota_producto: number | null; nota_servicio: number | null }): boolean {
  return a.nota_producto == null && a.nota_servicio == null
}

/** Puntos máximos de Local según el modelo de la auditoría. */
export function maxLocal(soloLocal: boolean): number {
  return soloLocal ? LOCAL_MAX_SOLO : AREA_MAX
}

/* Calificación dic-2026 (auditorías de solo Local):
   Local = 0.5 por cada apartado de cartelería + 1 por cada apartado de limpieza
   (máx. 5); las observaciones de Local son referenciales, no restan.
   Revisión Interna parte de 15 y resta el peso de cada observación, sin tope
   por aspecto (piso 0). Total = Local + RI = máx. 20. */
export const LOCAL_MAX_SOLO = 5
export const RI_BASE = 15

export interface ItemProducto {
  contiene: boolean
}

export interface ItemServicio {
  fid_speech:              boolean | null
  fid_nombre_camarero:     boolean | null
  fid_tarjeta:             boolean | null
  ups_bebidas:             boolean | null
  ups_meta_dia:            boolean | null
  pres_uniformes:          boolean | null
  pres_cabellos:           boolean | null
  pres_unas:               boolean | null
  pres_zapatos:            boolean | null
  pres_barba_o_maquillaje: boolean | null
  tiempo_entrante_ok:      boolean | null
  tiempo_principal_ok:     boolean | null
  tiempo_bebida_ok:        boolean | null
  tiempo_postre_ok:        boolean | null
  /** Activa/desactiva el bloque completo de los 4 tiempos base. NULL/undefined (auditorías viejas) = activo. */
  tiempos_base_activo:     boolean | null
  /** Solo locales marca 'cholito'. NULL/undefined (auditorías viejas) = no aplica. */
  tiempo_sandwich_activo:  boolean | null
  tiempo_jugos_activo:     boolean | null
  tiempo_sandwich_ok:      boolean | null
  tiempo_jugos_ok:         boolean | null
}

export interface ItemLocal {
  cart_actualizada: boolean | null
  cart_completa:    boolean | null
  limp_sala:        boolean | null
  limp_banos:       boolean | null
  limp_barras:      boolean | null
  limp_cocina:      boolean | null
}

export interface ObservacionCalculo {
  area:          Area
  severidad:     Severidad
  extrema_modo?: ExtremaModo | null
}

export type ConfigSeveridad = Record<Severidad, number>

const DEFAULT_CONFIG: ConfigSeveridad = {
  NINGUNA: 0,
  LEVE:    0.25,
  MEDIA:   0.50,
  GRAVE:   1.00,
  EXTREMA: 2.00,
}

/* ══════════════════════════════════════════════════════════════════════════
   Áreas 1-3 (Producto, Servicio, Local)

   Orden de cálculo por área (NO alterar el orden):
     1. Nota base por los checks (marcadas/total * AREA_MAX).
     2. Restar la suma de pesos fijos de las observaciones: Leve/Media/Grave
        MÁS las Extremadamente grave que estén en modo "PESO".
        (Las Extremadamente grave en modo "PORCENTAJE" NO restan peso fijo aquí,
        su efecto se aplica en el paso 3.)
     3. Si hay AL MENOS UNA observación Extremadamente grave en modo "PORCENTAJE"
        en esta área → multiplicar el resultado por 0.5. Es un tope, no acumulable:
        aunque haya varias observaciones en modo porcentaje, se aplica una sola vez.
     4. Piso en 0.

   El "doble castigo" (un check en falso baja la nota base Y además una observación
   resta encima) es intencional y se mantiene: no se compensa entre sí.
══════════════════════════════════════════════════════════════════════════ */

/** ¿Hay al menos una observación EXTREMA en modo PORCENTAJE en esta área? (paso 3) */
export function huboReduccion50PorExtrema(obs: ObservacionCalculo[], area: Area): boolean {
  return obs.some(o => o.area === area && o.severidad === 'EXTREMA' && o.extrema_modo === 'PORCENTAJE')
}

function aplicarDescuentosArea(
  base:   number,
  obs:    ObservacionCalculo[],
  area:   Area,
  config: ConfigSeveridad,
): number {
  const obsArea = obs.filter(o => o.area === area)

  // Paso 2: suma de pesos fijos (EXTREMA en modo PORCENTAJE no aporta peso fijo aquí)
  const descuentoFijo = obsArea.reduce((sum, o) => {
    if (o.severidad === 'EXTREMA' && o.extrema_modo === 'PORCENTAJE') return sum
    return sum + (config[o.severidad] ?? 0)
  }, 0)

  // Paso 3: ¿alguna EXTREMA en modo PORCENTAJE en esta área?
  const reducirAlCincuentaPorciento = huboReduccion50PorExtrema(obs, area)

  let resultado = base - descuentoFijo
  if (reducirAlCincuentaPorciento) resultado *= 0.5

  // Paso 4: piso en 0
  return Math.max(0, resultado)
}

export function calcularNotaProducto(
  items:  ItemProducto[],
  obs:    ObservacionCalculo[],
  config: ConfigSeveridad = DEFAULT_CONFIG,
): number {
  const marcadas = items.reduce((s, i) => s + (i.contiene ? 1 : 0), 0)
  const total = items.length
  // Sin platos evaluados → nota plena 6.67 (comportamiento confirmado)
  const base = total === 0 ? AREA_MAX : (marcadas / total) * AREA_MAX

  return aplicarDescuentosArea(base, obs, 'PRODUCTO', config)
}

const SERVICIO_CAMPOS_BASE: (keyof ItemServicio)[] = [
  'fid_speech', 'fid_nombre_camarero', 'fid_tarjeta',
  'ups_bebidas', 'ups_meta_dia',
  'pres_uniformes', 'pres_cabellos', 'pres_unas', 'pres_zapatos', 'pres_barba_o_maquillaje',
]  // 10 ítems, siempre cuentan

const SERVICIO_CAMPOS_TIEMPOS_BASE: (keyof ItemServicio)[] = [
  'tiempo_entrante_ok', 'tiempo_principal_ok', 'tiempo_bebida_ok', 'tiempo_postre_ok',
]  // 4 ítems, cuentan si el bloque de tiempos base está activo

/*
 * Denominador variable: checks_aplicables = 10 base
 *   + 4 si tiempos_base_activo (bloque de tiempos base ENTRANTE/PRINCIPAL/BEBIDA/POSTRE)
 *   + 1 si tiempo_sandwich_activo (solo Cholito)
 *   + 1 si tiempo_jugos_activo    (solo Cholito)
 *
 * Retrocompatibilidad: auditorías guardadas antes de este cambio no tienen estos
 * flags (NULL/undefined). tiempos_base_activo se trata como activo por defecto
 * (=> denominador 14, igual que antes). tiempo_sandwich_activo/tiempo_jugos_activo
 * se tratan como "no aplica" por defecto (nunca se sumaban antes de que existieran).
 */
export function calcularNotaServicio(
  srv:    Partial<ItemServicio>,
  obs:    ObservacionCalculo[],
  config: ConfigSeveridad = DEFAULT_CONFIG,
): number {
  const camposAplicables: (keyof ItemServicio)[] = [...SERVICIO_CAMPOS_BASE]

  if (srv.tiempos_base_activo !== false) camposAplicables.push(...SERVICIO_CAMPOS_TIEMPOS_BASE)
  if (srv.tiempo_sandwich_activo === true) camposAplicables.push('tiempo_sandwich_ok')
  if (srv.tiempo_jugos_activo    === true) camposAplicables.push('tiempo_jugos_ok')

  const aplicables = camposAplicables.length
  const trues = camposAplicables.filter(k => srv[k] === true).length
  // Defensivo: aplicables === 0 es imposible en la práctica (BASE siempre aporta 10).
  const base = aplicables === 0 ? AREA_MAX : (trues / aplicables) * AREA_MAX

  return aplicarDescuentosArea(base, obs, 'SERVICIO', config)
}

const LOCAL_CAMPOS: (keyof ItemLocal)[] = [
  'cart_actualizada', 'cart_completa', 'limp_sala', 'limp_banos', 'limp_barras', 'limp_cocina',
]  // 6 ítems

/** `max`: AREA_MAX en auditorías anteriores, NOTA_MAX en las de solo Local (ver maxLocal). */
export function calcularNotaLocal(
  local:  Partial<ItemLocal>,
  obs:    ObservacionCalculo[],
  config: ConfigSeveridad = DEFAULT_CONFIG,
  max:    number = AREA_MAX,
): number {
  if (max === LOCAL_MAX_SOLO) {
    const cart = (['cart_actualizada', 'cart_completa'] as const).filter(k => local[k] === true).length
    const limp = (['limp_sala', 'limp_banos', 'limp_barras', 'limp_cocina'] as const).filter(k => local[k] === true).length
    return cart * 0.5 + limp
  }
  const trues = LOCAL_CAMPOS.filter(k => local[k] === true).length
  const base  = (trues / 6) * max
  return aplicarDescuentosArea(base, obs, 'LOCAL', config)
}

/* ══════════════════════════════════════════════════════════════════════════
   Apartado 4 — Revisión Interna (NO suma, solo resta del total)

   Tres aspectos: RI_REVISION, RI_ROTULACION, RI_HIGIENE. Cada uno tiene un
   descuento máximo configurable (tope). Aquí la severidad EXTREMA NO tiene
   elección de modo: siempre usa su peso fijo configurado (igual que
   Leve/Media/Grave).

   Por aspecto: sumar el peso fijo de sus observaciones, topar la suma al
   max_descuento configurado de ese aspecto.
   descuento_revision_interna = suma de los 3 topes.
══════════════════════════════════════════════════════════════════════════ */

const ASPECTOS_RI: AspectoRI[] = ['RI_REVISION', 'RI_ROTULACION', 'RI_HIGIENE']

export interface ObservacionRI {
  aspecto:   AspectoRI
  severidad: Severidad
}

export type ConfigRI = Record<AspectoRI, number>  // max_descuento por aspecto

export interface DescuentoRIAspecto {
  aspecto:   AspectoRI
  descuento: number  // ya topado al max_descuento del aspecto
}

/** Desglose del descuento de Revisión Interna, un valor (ya topado) por cada aspecto. */
export function calcularDescuentoRevisionInternaPorAspecto(
  obs:        ObservacionRI[],
  configRI:   ConfigRI,
  configSev:  ConfigSeveridad = DEFAULT_CONFIG,
  sinTope:    boolean = false,
): DescuentoRIAspecto[] {
  return ASPECTOS_RI.map(aspecto => {
    const sumaAspecto = obs
      .filter(o => o.aspecto === aspecto)
      .reduce((s, o) => s + (configSev[o.severidad] ?? 0), 0)
    const tope = sinTope ? Infinity : (configRI[aspecto] ?? Infinity)
    return { aspecto, descuento: Math.min(sumaAspecto, tope) }
  })
}

export function calcularDescuentoRevisionInterna(
  obs:        ObservacionRI[],
  configRI:   ConfigRI,
  configSev:  ConfigSeveridad = DEFAULT_CONFIG,
  sinTope:    boolean = false,
): number {
  return calcularDescuentoRevisionInternaPorAspecto(obs, configRI, configSev, sinTope)
    .reduce((total, d) => total + d.descuento, 0)
}

/* ══════════════════════════════════════════════════════════════════════════
   Total
   total = max(0, (nota_producto + nota_servicio + nota_local) - descuento_ri)
   (nota_producto/servicio/local ya incluyen sus propios descuentos y el
   posible 50% de reducción por área.)
   En auditorías de solo Local, Producto y Servicio llegan como null:
   total = max(0, nota_local - descuento_ri).
══════════════════════════════════════════════════════════════════════════ */

export function calcularNotaTotal(
  notaProducto: number | null,
  notaServicio: number | null,
  notaLocal:    number,
  descuentoRI:  number = 0,
): number {
  if (notaProducto == null && notaServicio == null) {
    const total = notaLocal + Math.max(0, RI_BASE - descuentoRI)
    return Math.round(total * 100) / 100
  }
  const total = Math.max(0, (notaProducto ?? 0) + (notaServicio ?? 0) + notaLocal - descuentoRI)
  return Math.round(total * 100) / 100
}
