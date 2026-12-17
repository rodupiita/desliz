import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base: la app vive en https://<usuario>.github.io/desliz/ (no en la raíz del dominio)
export default defineConfig({
  base: '/desliz/',
  plugins: [react()],
})
