import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [
    react(),
    electron({
      entry: 'electron/main.js',
      vite: {
        build: {
          rollupOptions: {
            external: [
              '@prisma/client',
              '.prisma/client',
              'prisma'
            ]
          }
        }
      }
    }),
    renderer(),
    tailwindcss(),
  ],
  base: './', 
})