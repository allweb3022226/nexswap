# Nexswap Cloudflare 配置文档

适用场景：
- 前端站点 + API 服务已上线
- 源站部署在 Windows 服务器
- 需要提升抗 DDoS、访问稳定性和安全性

---

## 1. 推荐架构

- `nexswap.com`：前端站点
- `api.nexswap.com`：后端 API
- 两条 DNS 记录都开启 Cloudflare 代理（橙云）

目标：
- 用户只访问 Cloudflare
- 源站 IP 不直接暴露

---

## 2. SSL/TLS 设置

Cloudflare 控制台建议：

- SSL/TLS mode: `Full (strict)`
- 打开 `Always Use HTTPS`
- 打开 `Automatic HTTPS Rewrites`
- 最低 TLS 版本：`1.2`

---

## 3. 缓存策略（非常关键）

### 3.1 前端静态资源（建议缓存）

路径示例：
- `/assets/*`
- `*.js`, `*.css`, 图片文件

建议：
- 开启缓存
- TTL: `1d ~ 7d`

### 3.2 动态 API（默认不缓存）

路径示例：
- `/api/market/simple`
- `/api/estimate/*`
- `/api/transactions/*`

建议：
- 默认 `Bypass Cache`
- 如需减压，可对 `/api/market/simple` 做 `10~30 秒`短缓存（可选）

### 3.3 同步接口禁止缓存

路径：
- `/api/market/sync`

建议：
- 始终 `Bypass Cache`

---

## 4. WAF 规则建议

### 4.1 保护手动同步接口（优先级最高）

接口：
- `POST /api/market/sync`

建议：
- 只允许白名单 IP 访问（运维 IP）
- 其他请求直接 `Block`

### 4.2 保护行情查询接口

接口：
- `GET /api/market/simple`

建议：
- 配置 Rate Limit
- 超限动作用 `Managed Challenge`（先挑战，减少误伤）

### 4.3 全站 API 防护

路径前缀：
- `/api/*`（所有后端接口统一挂在此前缀下）

建议：
- 可疑流量 `Managed Challenge`
- 明显恶意流量 `Block`

---

## 5. Rate Limit 参考值

### `/api/market/simple`
- 规则：GET + 路径匹配 `/api/market/simple`
- 阈值：`180 req / 1 min / IP`
- 动作：`Managed Challenge`

### `/api/market/sync`
- 规则：POST + 路径匹配 `/api/market/sync`
- 阈值：`5 req / 10 min / IP`
- 动作：`Block 60 min`

### 全站 API 兜底
- 阈值：`600 req / 1 min / IP`
- 动作：`Managed Challenge`

---

## 6. 源站防护（必须做）

在源站防火墙配置：

1. 仅允许 Cloudflare 回源 IP 段访问 80/443
2. 禁止公网直接访问应用端口（如 3000）
3. 禁止公网直接访问 MongoDB 端口

说明：
- 这一步可以防止攻击者绕过 Cloudflare 直接打源站。

---

## 7. Bot 与攻击模式

建议开启：
- `Bot Fight Mode`
- 默认 DDoS 防护

攻击高峰时可临时开启：
- `Under Attack Mode`

---

## 8. 监控建议

每日关注：
- Security Events（是否有异常拦截峰值）
- Rate Limit 命中率（是否误伤正常用户）
- 源站 5xx 比例
- `/api/market/simple` 响应耗时

---

## 9. 常见问题

### Q1：为什么接口偶发 403/挑战？
- 可能命中了 WAF 或 Rate Limit
- 适当提高阈值，或改为 Challenge 而不是 Block

### Q2：为什么行情接口变慢？
- 检查动态 API 是否误缓存
- 检查源站数据库负载

### Q3：为什么同步接口失败？
- 检查 `/api/market/sync` 是否被 WAF 误拦截
- 检查白名单 IP 是否变化

---

## 10. 最低上线清单

- [ ] DNS 橙云代理已开启
- [ ] SSL 设置为 Full (strict)
- [ ] `/api/market/sync` 已做白名单保护
- [ ] `/api/market/simple` 已配置合理限速
- [ ] 动态 API 默认不缓存
- [ ] 源站只允许 Cloudflare 回源
- [ ] 已验证日志与告警链路

