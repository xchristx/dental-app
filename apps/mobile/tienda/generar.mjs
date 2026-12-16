// Genera el gráfico de funciones de Play (tienda/grafico.png, 1024 × 500)
// con Playwright (el de la web) y Chrome, como las e2e. Desde apps/mobile:
//   node tienda/generar.mjs
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const requerir = createRequire(new URL('../../web/package.json', import.meta.url))
const { chromium } = requerir('@playwright/test')

const html = new URL('./grafico.html', import.meta.url)
const salida = fileURLToPath(new URL('./grafico.png', import.meta.url))

const navegador = await chromium.launch({ channel: 'chrome' })
const pagina = await navegador.newPage({ viewport: { width: 1024, height: 500 } })
await pagina.goto(html.href)
await pagina.evaluate(() => document.fonts.ready)
await pagina.screenshot({ path: salida })
await navegador.close()
console.log(`Listo: ${salida}`)
