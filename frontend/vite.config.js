import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    // Configured for root domain deployment: https://lms.pahaldesign.com/
    const base = env.VITE_BASE_PATH || '/';

    return {
        base,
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
    };
});
