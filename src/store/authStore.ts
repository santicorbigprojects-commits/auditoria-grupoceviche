import { create } from 'zustand'
import type { Rol } from '../types'
import { cargarSesionDesdeAuth, cerrarSesion } from '../lib/auth'

interface AuthState {
  cut: string | null
  nombre: string | null
  rol: Rol | null
  cargando: boolean

  cargarSesion: () => Promise<void>
  /** Actualiza la sesión sin pantalla de carga: lo que esté abierto en la app sigue abierto. */
  refrescarSesion: () => Promise<void>
  logout: () => Promise<void>
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  cut: null,
  nombre: null,
  rol: null,
  cargando: true,

  async cargarSesion() {
    set({ cargando: true })
    const sesion = await cargarSesionDesdeAuth()
    if (sesion) {
      set({ cut: sesion.cut, nombre: sesion.nombre, rol: sesion.rol, cargando: false })
    } else {
      set({ cut: null, nombre: null, rol: null, cargando: false })
    }
  },

  async refrescarSesion() {
    if (!get().cut) return get().cargarSesion()
    const nueva = await cargarSesionDesdeAuth().catch(() => null)
    // null puede ser solo falta de red al volver a la app: se sigue con la sesión que había.
    // Un cierre de sesión de verdad llega por el evento SIGNED_OUT.
    if (!nueva) return
    const { cut, nombre, rol } = get()
    if (nueva.cut !== cut || nueva.nombre !== nombre || nueva.rol !== rol) {
      set({ cut: nueva.cut, nombre: nueva.nombre, rol: nueva.rol })
    }
  },

  async logout() {
    await cerrarSesion()
    set({ cut: null, nombre: null, rol: null })
  },

  isAuthenticated() {
    return !!get().cut
  },
}))
