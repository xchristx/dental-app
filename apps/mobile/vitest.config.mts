import { defineConfig } from 'vitest/config'

// Solo pruebas de lógica en Node (por ahora, que el tema coincida con la web).
// Las pantallas se prueban a mano en el emulador.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
})
