# Nexswap — Vue 3 + Vite (H5)

类似 Changelly 的加密货币兑换前端：**Vue 3 + Vue Router + Vite**，对接 ChangeNow API v2 与 CoinGecko 价格。

## 开发

```bash
npm install
npm run dev
```

开发环境下，Vite 会将 `/proxy-changenow`、`/proxy-coingecko` 转发到对应公网 API，避免浏览器 CORS。生产构建若直接请求 `https://api.changenow.io` 被拦截，请自建反向代理并通过环境变量配置（见 `.env.example`）。

## 构建

```bash
npm run build
```

产物在 `dist/`，可部署到任意静态托管。

## 配置 API Key

编辑 `src/utils/api.js` 中的 `API_KEY`（ChangeNow）。

## 脚本

| 命令 | 说明 |
|------|------|
| `npm run dev` | 本地开发 |
| `npm run build` | 生产构建 |
| `npm run preview` | 预览构建结果 |

## 目录结构

```
src/
  App.vue           # 底部 Tab + 路由出口
  main.js
  router/
  views/            # Swap / Market / Orders / OrderDetail
  utils/            # api, storage, format, coins
```

后续若要把 H5 包成 App，可将 `dist` 用 Capacitor 等方案包壳。
