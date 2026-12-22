import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      input: {
        home: fileURLToPath(new URL('./index.html', import.meta.url)),
        agenda: fileURLToPath(new URL('./agendar.html', import.meta.url)),
        teste: fileURLToPath(new URL('./teste.html', import.meta.url))
      }
    }
  }
});
