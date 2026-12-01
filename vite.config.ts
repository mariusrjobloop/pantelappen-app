/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Standard er node. Komponent- og hooktester velger jsdom selv med
    // «// @vitest-environment jsdom» øverst i filen.
    setupFiles: ['./src/test/setup.ts'],
  },
})
