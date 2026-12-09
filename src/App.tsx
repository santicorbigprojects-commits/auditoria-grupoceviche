import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { supabase } from './lib/supabase'
import { useAuthStore } from './store/authStore'

export default function App() {
  useEffect(() => {
    useAuthStore.getState().cargarSesion()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        useAuthStore.setState({ cut: null, nombre: null, rol: null, cargando: false })
      }
      // Supabase avisa SIGNED_IN cada vez que la página vuelve a verse (al volver de otra
      // pestaña, de la cámara o de WhatsApp) y TOKEN_REFRESHED cada hora. Si aquí saliera
      // la pantalla de carga, se desmontaría la app entera y se perdería lo que se estaba
      // rellenando (por ejemplo, una nueva auditoría a medias).
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        useAuthStore.getState().refrescarSesion()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return <RouterProvider router={router} />
}
