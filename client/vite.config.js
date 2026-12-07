import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // API requests already use this host; proxy image files through it too.
  const apiHost = (env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api\/?$/, '');

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        // Art and product records store paths such as /uploads/seed/image.jpg.
        '/uploads': { target: apiHost, changeOrigin: true },
      },
    },
  };
});
