// Felles oppsett for alle tester (vite.config.ts → test.setupFiles)
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Fjern det som ble tegnet i forrige test (Vitest kjører uten globale afterEach)
afterEach(() => {
  cleanup()
})
