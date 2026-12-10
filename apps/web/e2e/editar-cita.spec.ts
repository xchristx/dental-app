// Editar una cita (0036): corregir un error al agendar sin reagendar.
// Todo pasa el sábado de la semana siguiente: un día futuro y sin citas.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { reiniciarBase } from './apoyo/base'
import { dia, diaLargo } from './apoyo/fechas'
import {
  abrirCita,
  botones,
  buscarPaciente,
  campo,
  citasVisibles,
  control,
  datos,
  descripcion,
  entrarComoDemo,
  hoja,
  titulo,
  valor,
} from './apoyo/pagina'

const SABADO = dia(12)

test.describe.configure({ mode: 'serial' })

let page: Page
let h: Locator

test.beforeAll(async ({ browser }) => {
  await reiniciarBase()
  page = await browser.newPage()
  h = hoja(page)
  await entrarComoDemo(page, `/?fecha=${SABADO}`)
})

test.afterAll(() => page.close())

const delSabado = () => citasVisibles(page, diaLargo(SABADO))
const enviar = () => h.locator('button[type=submit]').click()

test('una cita agendada por error a las 21:00 se corrige a las 09:00', async () => {
  await control(page, 'Agendar').click()
  await buscarPaciente(h).fill('lucia')
  await control(h, 'Lucía Fernández').click()
  await campo(h, 'Tipo de cita').selectOption({ label: 'Control' })
  await campo(h, 'Hora').fill('21:00')
  await enviar()
  await expect(h).toBeHidden()

  await abrirCita(page, 'Lucía Fernández')
  const url = page.url()
  await control(h, 'Editar').click()
  await expect(titulo(h)).toHaveText('Editar la cita de Lucía Fernández')
  await expect(buscarPaciente(h), 'no pide elegir paciente').toHaveCount(0)
  // Empieza con la hora que tiene, no con el primer horario libre.
  expect(await campo(h, 'Hora').inputValue()).toBe('21:00')
  expect(await valor(h, 'Tipo de cita')).toBe('Control')

  await campo(h, 'Hora').fill('09:00')
  await enviar()

  // Es la misma cita, con la hora nueva, y no queda otra cancelada.
  await expect(titulo(h)).toHaveText('Lucía Fernández')
  expect(page.url()).toBe(url)
  await expect(descripcion(h)).toContainText(`${diaLargo(SABADO)} · 09:00`)
  expect(await datos(h)).toMatchObject({ Estado: 'Agendada', Tipo: 'Control' })
  await expect(delSabado()).toHaveCount(1)
})

test('si estaba confirmada y cambia la hora, vuelve a agendada', async () => {
  await control(h, 'Confirmó').click()
  await expect.poll(async () => (await datos(h)).Estado).toBe('Confirmada')

  await control(h, 'Editar').click()
  await campo(h, 'Hora').fill('09:30')
  await enviar()
  await expect(descripcion(h)).toContainText('09:30')
  expect(await datos(h)).toMatchObject({ Estado: 'Agendada' })
})

test('una cita cancelada ya no se edita', async () => {
  await control(h, 'Cancelar cita').click()
  await control(h, 'Sí, cancelar').click()
  await expect.poll(async () => (await datos(h)).Estado).toBe('Cancelada')
  expect(await botones(h)).not.toContain('Editar')
})
