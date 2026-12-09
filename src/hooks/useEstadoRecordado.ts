import { useEffect, useState } from 'react'

/**
 * useState que sobrevive a una recarga de la página (sessionStorage: solo esta pestaña).
 * Sirve para volver a la misma sección si el teléfono recarga la app, por ejemplo al
 * volver de la cámara. `null` borra el valor guardado.
 */
export function useEstadoRecordado<T extends string | null>(
  clave: string,
  inicial: T,
  esValido: (valor: string) => boolean,
): [T, (valor: T) => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = sessionStorage.getItem(clave)
      return guardado !== null && esValido(guardado) ? (guardado as T) : inicial
    } catch {
      return inicial
    }
  })

  useEffect(() => {
    try {
      if (valor === null) sessionStorage.removeItem(clave)
      else sessionStorage.setItem(clave, valor)
    } catch {
      /* sin almacenamiento: solo dura mientras la página siga abierta */
    }
  }, [clave, valor])

  return [valor, setValor]
}
