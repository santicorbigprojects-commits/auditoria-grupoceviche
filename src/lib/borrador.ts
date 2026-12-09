/*
 * Borradores de "Nueva auditoría" guardados en el dispositivo (localStorage).
 *
 * Mientras se rellena una auditoría, cada cambio se guarda aquí. Así no se pierde si el
 * teléfono cierra la página (por ejemplo, al abrir la cámara en Android) o si se recarga.
 * Hay un borrador por tipo de auditoría y por usuario (CUT): en un dispositivo compartido,
 * cada auditor ve solo el suyo. Al guardar la auditoría o al descartarla, se borra.
 *
 * Si el navegador no deja guardar (modo privado, sin espacio), todo sigue funcionando en
 * memoria, como antes.
 */

export type TipoBorrador = 'calidad' | 'seguridad' | 'obrador'

/** Cambiar si cambia la forma de los datos guardados: los borradores viejos se ignoran. */
const VERSION = 1

interface Guardado<T> {
  v:          number
  guardado_en: string   // ISO
  datos:      T
}

function clave(tipo: TipoBorrador, cut: string): string {
  return `au-borrador:${tipo}:${cut}`
}

export function leerBorrador<T>(tipo: TipoBorrador, cut: string): { datos: T; guardadoEn: string } | null {
  try {
    const crudo = localStorage.getItem(clave(tipo, cut))
    if (!crudo) return null
    const g = JSON.parse(crudo) as Guardado<T>
    if (g?.v !== VERSION || !g.datos) return null
    return { datos: g.datos, guardadoEn: g.guardado_en }
  } catch {
    return null
  }
}

export function guardarBorrador<T>(tipo: TipoBorrador, cut: string, datos: T): void {
  try {
    const g: Guardado<T> = { v: VERSION, guardado_en: new Date().toISOString(), datos }
    localStorage.setItem(clave(tipo, cut), JSON.stringify(g))
  } catch {
    /* sin almacenamiento: el borrador sigue solo en memoria */
  }
}

export function borrarBorrador(tipo: TipoBorrador, cut: string): void {
  try { localStorage.removeItem(clave(tipo, cut)) } catch { /* nada que borrar */ }
}

export function hayBorrador(tipo: TipoBorrador, cut: string): boolean {
  return leerBorrador(tipo, cut) !== null
}
