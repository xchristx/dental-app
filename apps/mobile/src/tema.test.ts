/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { colores, lugares } from './tema'

// La web define los tokens en globals.css; la app los repite en tema.ts. Si
// alguien cambia uno de los dos, este test lo marca (docs/diseno.md).
const css = readFileSync(
  fileURLToPath(new URL('../../web/src/globals.css', import.meta.url)),
  'utf8',
)

function variable(nombre: string): string {
  const valor = new RegExp(`--${nombre}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)?.[1]
  if (!valor) throw new Error(`globals.css no tiene --${nombre}`)
  return valor.toLowerCase()
}

describe('tema de la app Android', () => {
  it.each([
    ['fondo', 'background'],
    ['superficie', 'card'],
    ['borde', 'border'],
    ['bordeCampo', 'input'],
    ['texto', 'foreground'],
    ['textoSecundario', 'muted-foreground'],
    ['muted', 'muted'],
    ['accion', 'primary'],
    ['accionHover', 'primary-hover'],
    ['sobreAccion', 'primary-foreground'],
    ['peligro', 'destructive'],
    ['peligroFondo', 'destructive-bg'],
    ['aviso', 'warning'],
    ['avisoFondo', 'warning-bg'],
    ['odontogramaRojo', 'odontograma-rojo'],
    ['odontogramaAzul', 'odontograma-azul'],
  ] as const)('%s es --%s de la web', (token, css) => {
    expect(colores[token]).toBe(variable(css))
  })

  it.each(Object.keys(lugares) as (keyof typeof lugares)[])('el lugar %s es igual', (color) => {
    expect(lugares[color]).toEqual({
      fondo: variable(`lugar-${color}`),
      texto: variable(`lugar-${color}-fg`),
    })
  })
})
