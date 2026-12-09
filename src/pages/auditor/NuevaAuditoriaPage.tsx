import TrackingPage from './TrackingPage'
import SeguridadAlimentariaPage from './SeguridadAlimentariaPage'
import AuditoriaObradorPage from './AuditoriaObradorPage'
import { useAuthStore } from '../../store/authStore'
import { useEstadoRecordado } from '../../hooks/useEstadoRecordado'
import { hayBorrador, type TipoBorrador } from '../../lib/borrador'

type Tipo = TipoBorrador | null

const TIPOS: TipoBorrador[] = ['calidad', 'seguridad', 'obrador']
const esTipo = (valor: string) => (TIPOS as string[]).includes(valor)

export default function NuevaAuditoriaPage() {
  const cut = useAuthStore(s => s.cut)
  // El tipo elegido se recuerda en esta pestaña, igual que la sección en AuditorPage.
  const [tipo, setTipo] = useEstadoRecordado<Tipo>(`au-nueva-tipo:${cut ?? ''}`, null, esTipo)
  const conBorrador = (t: TipoBorrador) => !!cut && hayBorrador(t, cut)

  if (tipo) {
    return (
      <>
        <div className="px-6 pt-6 max-w-5xl mx-auto">
          <button
            type="button"
            onClick={() => setTipo(null)}
            className="flex items-center gap-1.5 text-sm text-navy/50 hover:text-navy transition"
          >
            ← Cambiar tipo de auditoría
          </button>
        </div>
        {tipo === 'calidad' ? <TrackingPage /> : tipo === 'seguridad' ? <SeguridadAlimentariaPage /> : <AuditoriaObradorPage />}
      </>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-navy" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Nueva auditoría
        </h2>
        <p className="text-sm text-navy/40 mt-0.5">Elige el tipo de evaluación que vas a realizar.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        <TipoCard
          titulo="Auditoría de calidad"
          descripcion="Local y revisión interna. Nota numérica sobre 20."
          icon={<IconCalidad />}
          borrador={conBorrador('calidad')}
          onClick={() => setTipo('calidad')}
        />
        <TipoCard
          titulo="Evaluación de Seguridad Alimentaria"
          descripcion="Higiene, APPCC y buenas prácticas. Resultado cualitativo por semáforo."
          icon={<IconSeguridad />}
          borrador={conBorrador('seguridad')}
          onClick={() => setTipo('seguridad')}
        />
        <TipoCard
          titulo="Auditoría de Obrador"
          descripcion="Plancha/Salsa, Pastelería o Panadería. 5 aspectos con pesos, nota sobre 20."
          icon={<IconObrador />}
          borrador={conBorrador('obrador')}
          onClick={() => setTipo('obrador')}
        />
      </div>
    </div>
  )
}

function TipoCard({
  titulo, descripcion, icon, borrador, onClick,
}: { titulo: string; descripcion: string; icon: React.ReactNode; borrador: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-white rounded-2xl border-2 border-navy/10 p-6 hover:border-naranja hover:shadow-lg
                 hover:shadow-naranja/10 transition-all group"
    >
      {/* Si la tarjeta es estrecha (móvil), la marca de borrador pasa debajo del icono */}
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-naranja/10 text-naranja flex items-center justify-center
                        group-hover:bg-naranja group-hover:text-white transition-colors">
          {icon}
        </div>
        {borrador && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold leading-tight px-2.5 py-1
                           rounded-full bg-ambar/15 text-ambar">
            <span className="w-1.5 h-1.5 flex-shrink-0 rounded-full bg-ambar" aria-hidden="true" />
            Borrador sin guardar
          </span>
        )}
      </div>
      <h3 className="text-base font-bold text-navy mb-1.5" style={{ fontFamily: 'Poppins, sans-serif' }}>
        {titulo}
      </h3>
      <p className="text-sm text-navy/50 leading-relaxed">{descripcion}</p>
    </button>
  )
}

function IconCalidad() {
  return (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  )
}

function IconSeguridad() {
  return (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6l7-3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
    </svg>
  )
}

function IconObrador() {
  return (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M4 21V9l8-6 8 6v12M4 21h16M9 21v-6h6v6" />
    </svg>
  )
}
