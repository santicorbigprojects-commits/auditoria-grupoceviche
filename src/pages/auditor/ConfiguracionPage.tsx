import { useState } from 'react'
import ConfigSeveridad  from '../../components/config/ConfigSeveridad'
import ConfigSeveridadObrador from '../../components/config/ConfigSeveridadObrador'
import ConfigRI         from '../../components/config/ConfigRI'

/*
 * Producto y Servicio están en pausa (dic-2026): se ocultan sus pestañas
 * (Platos, Combos y Tiempos objetivo). Los componentes GestionPlatos,
 * GestionCombos y ConfigTiempos y sus datos se conservan; para reactivarlos
 * basta con volver a añadir las pestañas (y las secciones en TrackingPage,
 * ver lib/calculo.ts).
 */
type Tab = 'severidad' | 'revision_interna' | 'severidad_obrador'

const TABS: { key: Tab; label: string }[] = [
  { key: 'severidad',         label: 'Pesos de severidad' },
  { key: 'revision_interna',  label: 'Revisión Interna'   },
  { key: 'severidad_obrador', label: 'Severidad Obrador'  },
]

export default function ConfiguracionPage() {
  const [tab, setTab] = useState<Tab>('severidad')

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-navy" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Configuración
        </h2>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-6 bg-navy/5 rounded-xl p-1 w-fit">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === t.key
                ? 'bg-white text-navy shadow-sm'
                : 'text-navy/45 hover:text-navy'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Contenido */}
      {tab === 'severidad' && (
        <div className="bg-white rounded-2xl border border-navy/10 shadow-sm p-6">
          <h3 className="text-base font-bold text-navy mb-1" style={{ fontFamily: 'Poppins, sans-serif' }}>
            Pesos de severidad
          </h3>
          <ConfigSeveridad />
        </div>
      )}
      {tab === 'revision_interna' && (
        <div className="bg-white rounded-2xl border border-navy/10 shadow-sm p-6">
          <h3 className="text-base font-bold text-navy mb-1" style={{ fontFamily: 'Poppins, sans-serif' }}>
            Topes de descuento — Revisión Interna
          </h3>
          <ConfigRI />
        </div>
      )}
      {tab === 'severidad_obrador' && (
        <div className="bg-white rounded-2xl border border-navy/10 shadow-sm p-6">
          <h3 className="text-base font-bold text-navy mb-1" style={{ fontFamily: 'Poppins, sans-serif' }}>
            Pesos de severidad — Obradores
          </h3>
          <ConfigSeveridadObrador />
        </div>
      )}
    </div>
  )
}
