import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Change base if your repo name is different
export default defineConfig({
  plugins: [react()],
  base: '/Pineapple/',
})