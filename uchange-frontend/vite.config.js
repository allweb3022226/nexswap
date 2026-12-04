import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    proxy: {
      '/proxy-changenow': {
        target: 'https://api.changenow.io/v2',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/proxy-changenow/, ''),
      },
      '/proxy-coingecko': {
        target: 'https://api.coingecko.com/api/v3',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/proxy-coingecko/, ''),
      },
      '/proxy-pairs': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/proxy-pairs/, '/api'),
      },
      // 代币图标：与 myprogram 的 public/icons 一致，开发时走本机 3000 端口
      '/icons': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
      // 行情图标：与 myprogram 的 public/market-icons 一致
      '/market-icons': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
})
