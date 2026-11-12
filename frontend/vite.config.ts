import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // ルートの .env(Git 管理外)から API_URL と ORIGIN_SECRET を読む。VITE_ 以外は画面のコードには入らない。
  const env = loadEnv(mode, '..', '')

  return {
    plugins: [react()],
    server: {
      // 開発中だけ: /api を API Gateway に中継し、秘密ヘッダーを付ける。
      // 理由: 本番では CloudFront が同じ役目をする。ブラウザに秘密の値を渡さないため、ここで付ける。
      proxy: env.API_URL
        ? {
            '/api': {
              target: env.API_URL,
              changeOrigin: true,
              headers: { 'x-origin-verify': env.ORIGIN_SECRET ?? '' },
            },
          }
        : undefined,
    },
  }
})
