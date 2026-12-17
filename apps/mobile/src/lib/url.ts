/**
 * Los parámetros de una URL de vuelta, como sifel://auth/callback?code=…, con
 * los de la query y los del fragmento (#). Se arma a mano para no depender de
 * URLSearchParams en Hermes. Si un nombre se repite, gana el último.
 */
export function parametrosDeUrl(url: string): Map<string, string> {
  const parametros = new Map<string, string>()
  const inicio = url.search(/[?#]/)
  if (inicio === -1) return parametros
  for (const par of url.slice(inicio + 1).split(/[&#?]/)) {
    if (!par) continue
    const igual = par.indexOf('=')
    const nombre = igual === -1 ? par : par.slice(0, igual)
    const valor = igual === -1 ? '' : par.slice(igual + 1)
    parametros.set(decodificar(nombre), decodificar(valor))
  }
  return parametros
}

function decodificar(texto: string) {
  const conEspacios = texto.replace(/\+/g, ' ')
  try {
    return decodeURIComponent(conEspacios)
  } catch {
    return conEspacios
  }
}
