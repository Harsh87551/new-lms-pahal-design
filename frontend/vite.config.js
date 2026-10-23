import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// https://vite.dev/config/
export default defineConfig({
    base: process.env.VITE_BASE_PATH || (process.env.NODE_ENV === 'production' ? '/lms/' : '/'),
    plugins: [react()],
    optimizeDeps: {
        include: ['react-select', 'sweetalert2', 'lucide-react', 'axios'],
    },
    server: {
        port: 5173,
        host: true,
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false,
    },
});
