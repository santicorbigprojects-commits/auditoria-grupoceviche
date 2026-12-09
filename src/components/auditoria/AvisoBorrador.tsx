import { useState } from 'react'
import ConfirmModal from '../ui/ConfirmModal'

interface Props {
  /** Borra el borrador (y sus fotos, si tiene). */
  onDescartar: () => Promise<void>
  /** Texto del aviso de confirmación. */
  mensaje?: string
}

/**
 * Línea bajo el título de una auditoría nueva a medias: avisa de que se guarda sola en el
 * dispositivo y permite descartarla para empezar de cero.
 */
export default function AvisoBorrador({
  onDescartar,
  mensaje = 'Se borrará todo lo que has rellenado en esta auditoría. No se puede deshacer.',
}: Props) {
  const [preguntando, setPreguntando] = useState(false)
  const [descartando, setDescartando] = useState(false)

  async function confirmar() {
    setDescartando(true)
    try {
      await onDescartar()
      setPreguntando(false)
    } finally {
      setDescartando(false)
    }
  }

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy/50">
        <span className="inline-flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round"
              d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
          </svg>
          Borrador guardado en este dispositivo hasta que pulses Guardar.
        </span>
        <button
          type="button"
          onClick={() => setPreguntando(true)}
          className="font-semibold text-navy/60 underline underline-offset-2 hover:text-terranova transition
                     rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-naranja/40"
        >
          Descartar borrador
        </button>
      </div>

      {preguntando && (
        <ConfirmModal
          titulo="Descartar borrador"
          mensaje={mensaje}
          confirmando={descartando}
          textoConfirmar="Descartar"
          textoConfirmando="Descartando…"
          onConfirm={confirmar}
          onCancel={() => setPreguntando(false)}
        />
      )}
    </>
  )
}
