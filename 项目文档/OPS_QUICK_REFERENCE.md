# Nexswap 运维速查（Windows）

这是一份精简版运维文档，只保留日常最常用操作。

## 1) 常用路径

- 项目根目录：`C:\srv\nexswap`
- 后端目录：`C:\srv\nexswap\uchange-backend`

---

## 2) 启动与重启

```powershell
cd C:\srv\nexswap\uchange-backend
npm start
```

PM2 托管方式：

```powershell
pm2 start .\bin\www --name nexswap-api
pm2 restart nexswap-api
pm2 stop nexswap-api
pm2 delete nexswap-api
```

---

## 3) 查看状态与日志

```powershell
pm2 status
pm2 logs nexswap-api
pm2 logs nexswap-api --lines 200
pm2 monit
```

---

## 4) 行情相关接口

- 读库接口：`GET /api/market/simple`
- 手动同步：`POST /api/market/sync`

说明：
- 前端读行情只走 `/api/market/simple`
- 同步由定时任务 + `/api/market/sync` 手动触发

---

## 5) 关键环境变量

```env
COINGECKO_API_KEY=你的KEY
MARKET_SYNC_ENABLED=true
MARKET_SYNC_INTERVAL_MS=300000
MARKET_SYNC_LIMIT=1000
COINGECKO_PAGE_DELAY_MS=1200
COINGECKO_RETRY_LIMIT=3
```

---

## 6) 常见问题与处理

### A. `/api/market/simple` 调用很频繁

原因：前端轮询。  
处理：把前端轮询间隔调大（建议 60~300 秒）。

### B. 同步报 429（上游限流）

处理顺序：
1. 增大 `COINGECKO_PAGE_DELAY_MS`（如 1500~2000）
2. 保持同步间隔 5 分钟或更长
3. 观察一段时间再决定是否降低同步数量

### C. 成交量字段没有值

检查：
1. 是否执行过同步（自动或手动）
2. 数据库文档是否有 `volume24hRaw` 和 `volume24hText`

### D. 服务重启后没自动起来

检查：
1. PM2 进程是否存在：`pm2 status`
2. 是否已 `pm2 save`
3. 是否配置了 Windows 开机自启服务

---

## 7) 上线后每日巡检（2分钟）

1. `pm2 status` 看进程是否 online  
2. `pm2 logs nexswap-api --lines 100` 看是否有连续报错  
3. 抽查 `GET /api/market/simple` 是否正常返回  
4. 看最近一次 `market-sync` 是否成功  

