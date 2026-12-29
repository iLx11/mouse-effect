import { defineConfig } from 'vite'
export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 650 },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/report/**', '**/.temp/**'] },
  },
})
