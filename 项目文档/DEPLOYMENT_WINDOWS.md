# Nexswap Windows 部署文档

本文档用于将 `nexswap` 项目稳定部署到 Windows 服务器，并长期运行。

## 1. 部署目标

- 后端服务长期稳定运行（自动重启、开机自启）
- 行情数据从数据库读取，避免前端直连上游
- 后台定时同步上游行情到 MongoDB
- 便于新手排查常见问题

---

## 2. 环境要求

- Windows Server 2019/2022（或 Windows 10/11 服务器环境）
- Node.js LTS（建议 20.x）
- MongoDB（本机或远程）
- Git（可选）
- PM2（进程守护）

---

## 3. 代码部署

```powershell
cd C:\srv
git clone <你的仓库地址>
cd nexswap
```

后端目录：

```powershell
cd .\uchange-backend
npm install
```

前端目录（如需重新构建）：

```powershell
cd ..\uchange-frontend
npm install
npm run build
```

---

## 4. 环境变量配置（重点）

在 `uchange-backend` 目录配置 `.env`（或系统环境变量）：

```env
# CoinGecko
COINGECKO_API_KEY=你的API_KEY

# 行情同步任务
MARKET_SYNC_ENABLED=true
MARKET_SYNC_INTERVAL_MS=300000
MARKET_SYNC_LIMIT=1000

# 上游请求限流保护（可选）
COINGECKO_PAGE_DELAY_MS=1200
COINGECKO_RETRY_LIMIT=3
```

说明：

- `MARKET_SYNC_INTERVAL_MS=300000` 表示每 5 分钟同步一次。
- `MARKET_SYNC_LIMIT=1000` 表示每次同步前 1000 个代币。

---

## 5. 本地启动验证

```powershell
cd C:\srv\nexswap\uchange-backend
npm start
```

至少验证以下内容：

1. 服务启动无报错
2. 日志出现 `market-sync` 启动信息
3. `GET /api/market/simple` 返回 200
4. 5 分钟后看到一次同步日志

---

## 6. PM2 长期托管（推荐）

安装 PM2：

```powershell
npm i -g pm2 pm2-logrotate
```

启动后端：

```powershell
cd C:\srv\nexswap\uchange-backend
pm2 start .\bin\www --name nexswap-api
pm2 save
pm2 install pm2-logrotate
```

常用命令：

```powershell
pm2 status
pm2 logs nexswap-api
pm2 restart nexswap-api
pm2 stop nexswap-api
pm2 monit
```

---

## 7. 开机自启

建议把 PM2 注册为 Windows 服务（可用 `pm2-windows-service` 或 NSSM），确保服务器重启后自动恢复服务。

目标效果：

- 无需人工登录执行 `npm start`
- 进程异常自动重启

---

## 8. 当前行情接口策略

所有业务 HTTP API 统一挂在 **`/api`** 前缀下（例如 `/api/login`、`/api/market/simple`）；`uchange-backend/public` 下的静态文件仍按原路径直接访问。

- `GET /api/market/simple`：只读数据库（快）
- `POST /api/market/sync`：手动触发上游同步写库
- 后台定时任务：按配置自动同步写库

这样可以保证前端读取速度稳定，同时又能按计划更新数据。

---

## 9. 稳定性测试建议

上线前至少进行 2~6 小时连续运行测试：

1. 同步任务是否按间隔执行
2. 是否出现连续失败（如 429 限流）
3. `/api/market/simple` 是否持续毫秒级返回
4. 内存是否异常持续增长

---

## 10. 常见问题排查

### 10.1 `/api/market/simple` 一直被调用

通常是前端轮询导致（例如 30 秒轮询）。如果后端是 5 分钟同步一次，可把前端轮询调大到 60~300 秒。

### 10.2 同步失败 429

- 增大 `COINGECKO_PAGE_DELAY_MS`
- 保持 5 分钟或更长间隔同步
- 必要时降低同步数量

### 10.3 成交量字段为空

确认已经执行过同步（手动或定时），并检查数据库中是否已有 `volume24hRaw/volume24hText` 字段。

---

## 11. 安全建议（最小集）

- API Key 仅放在环境变量，不写入代码仓库
- 生产环境建议通过反向代理暴露服务（Nginx/Caddy/IIS）
- 给手动同步接口增加简单鉴权，避免被滥用

---

## 12. 上线检查清单

- [ ] Node/Mongo 版本正常
- [ ] `.env` 配置完成并生效
- [ ] `npm install` 完成
- [ ] `npm start` 启动验证通过
- [ ] PM2 托管成功
- [ ] 开机自启配置完成
- [ ] 定时同步日志正常
- [ ] `/api/market/simple` 返回正常
- [ ] 日志轮转启用

