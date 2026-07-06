# Uchange Admin

Nexswap 管理后台第一期 MVP（仅前端 + Mock 数据）。

## 启动

```bash
cd uchange-admin
npm install
npm run dev
```

默认地址：http://localhost:5174

## 演示登录

- 用户名：`admin`
- 密码：`admin123`

## 页面

| 路由 | 功能 |
|------|------|
| `/login` | 管理员登录 |
| `/dashboard` | 概览仪表盘 |
| `/users` | 用户列表 |
| `/users/:id` | 用户详情 |
| `/orders` | 订单列表 |
| `/orders/:id` | 订单详情 |
| `/commissions` | 佣金明细 |
| `/withdrawals` | 提现记录 |

## 切换真实 API

后端就绪后，修改 `src/utils/constants.js`：

```js
export const USE_MOCK = false
```

开发环境 Vite 已将 `/api` 代理到 `http://127.0.0.1:3000`。

## 技术栈

Vue 3 + Vite + Element Plus + Vue Router
