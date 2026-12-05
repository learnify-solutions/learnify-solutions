import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: 'esnext',
      minify: 'esbuild' as const,
      cssCodeSplit: true,
      sourcemap: false,
      chunkSizeWarningLimit: 300,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('/motion/') || id.includes('framer-motion')) {
                return 'vendor-motion';
              }
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('scheduler')) {
                return 'vendor-react';
              }
              if (id.includes('@supabase')) {
                return 'vendor-supabase';
              }
            }
            if (id.includes('regionalSeoData')) {
              return 'regional-seo';
            }
            if (id.includes('ciscoCoursesData')) {
              return 'cisco-catalog';
            }
            if (id.includes('coursesData')) {
              return 'courses-catalog';
            }
            if (id.includes('examPrepMeta')) {
              return 'exam-prep-meta';
            }
            if (id.includes('defaultCmsData')) {
              return 'cms-defaults';
            }
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
