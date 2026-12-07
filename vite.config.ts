import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { attachExtractUrlMiddleware } from './server/urlExtractor';
import { attachTranslateMiddleware } from './server/translator';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'le-ricette-di-barbara-server',
      configureServer(server) {
        attachExtractUrlMiddleware(server.middlewares);
        attachTranslateMiddleware(server.middlewares);
      },
      configurePreviewServer(server) {
        attachExtractUrlMiddleware(server.middlewares);
        attachTranslateMiddleware(server.middlewares);
      },
    },
  ],
  server: {
    port: 5173,
    host: true,
  },
});
