import { useLayoutEffect } from 'react'
import type { StoreApi } from 'zustand'
import { leerBorrador, guardarBorrador, borrarBorrador, type TipoBorrador } from '../lib/borrador'

/** De quién es lo que hay en memoria en cada store de "nueva auditoría" (CUT). */
const duenos = new WeakMap<object, string>()

export interface OpcionesBorrador<D> {
  /** Los campos que se guardan (sin las funciones del store). */
  datos:     (s: D) => D
  /** true si no hay nada que guardar (formulario sin empezar). */
  estaVacio: (d: D) => boolean
  /** Formulario vacío, para empezar de cero. */
  vacio:     () => D
}

/**
 * Conecta el store de una nueva auditoría con su borrador del dispositivo (lib/borrador.ts).
 *
 * - Si lo que hay en memoria no es de este usuario (la página se acaba de abrir o recargar,
 *   o ha entrado otra persona), se carga su borrador guardado, si tiene.
 * - Si es suyo (ha ido a otra sección y ha vuelto), se queda lo de memoria.
 * - Cada cambio se guarda; si el formulario queda vacío, se borra el borrador.
 *
 * Con `cut` null no hace nada: así se desactiva en modo edición.
 */
export function useBorrador<S extends D, D extends object>(
  api: StoreApi<S>,
  tipo: TipoBorrador,
  cut: string | null,
  opciones: OpcionesBorrador<D>,
): void {
  const { datos, estaVacio, vacio } = opciones

  useLayoutEffect(() => {
    if (!cut) return

    if (duenos.get(api) !== cut) {
      const guardado = leerBorrador<D>(tipo, cut)
      api.setState({ ...vacio(), ...(guardado?.datos ?? {}) } as Partial<S>)
      duenos.set(api, cut)
    }

    const persistir = (s: S) => {
      const d = datos(s)
      if (estaVacio(d)) borrarBorrador(tipo, cut)
      else guardarBorrador(tipo, cut, d)
    }
    // Lo que cambió mientras el formulario no estaba en pantalla (p. ej. una foto que terminó
    // de subirse después de cambiar de sección) se guarda ahora.
    persistir(api.getState())
    return api.subscribe(persistir)
  }, [api, tipo, cut, datos, estaVacio, vacio])
}
