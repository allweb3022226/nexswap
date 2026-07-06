# 常见问题排查

## 1. 事务报错：`Transaction numbers are only allowed on a replica set member`

**现象：** `withTransaction` 或 `startSession` 直接报错，提现卡在「提现申请失败」500。

**原因：** 本地 MongoDB 若是 standalone（单机普通模式），不支持事务。

**处理：**

1. 开发环境把 MongoDB 配成单节点副本集（replica set）
2. 或连 Atlas / 已开副本集的远程库

**验证：** mongo shell 执行 `rs.status()`，能返回副本集状态即 OK。

---

## 2. 并发提现防不住，`11000` 从不出现

**现象：** 两笔同时提现都成功，或第二笔没返回 429。

**排查清单：**

| 检查项 | 怎么做 |
|--------|--------|
| 索引是否在库里 | `db.commission_withdrawals.getIndexes()` 看是否有 `unique` + `partialFilterExpression: { status: 'pending' }` |
| 是否同步索引 | 启动时 `await CommissionWithdrawalModel.syncIndexes()`，或手动建索引 |
| create 是否用对 Model | 必须 `CommissionWithdrawalModel`，不能写成 `CommissionLedgerModel` |
| catch 是否判断 11000 | `error.code ?? error.cause?.code === 11000` |
| 脏数据 | 库里是否已有同一用户两条 `pending`；有则索引建不起来，需先清理 |

**验证：** 故意连续快速点两次提现，第二笔应 429 或事务回滚后余额只扣一次。

---

## 3. 限流 `withdrawLimiter` 不生效

**现象：** 1 分钟内请求超过 `max` 次仍返回 200/400，而不是 429。

**排查清单：**

| 检查项 | 怎么做 |
|--------|--------|
| 是否挂到路由 | `router.post('/withdraw', checkToken, withdrawLimiter, handler)` |
| 是否 export | `rateLimit.js` 的 `module.exports` 含 `withdrawLimiter` |
| 是否写了 `max` | 只有 `windowMs` 不够，必须 `max: 2` 等 |
| 是否同 IP | 限流按 IP；换网络/设备会重新计数 |
| `trust proxy` | 在 CDN/Nginx 后要 `app.set('trust proxy', ...)` 才能拿到真实 IP |

**注意：** 限流是辅助，不能替代数据库唯一索引。

---

## 4. 补偿后用户仍卡在 `pending`，无法再提现

**现象：** 链上失败后余额好像加回来了，但 `inFlight` / 唯一索引仍挡住新提现。

**可能原因：**

- 补偿事务里 `rejected` 的 `updateOne` 失败（`modifiedCount === 0`），但余额已加回
- 补偿只执行了一半（未用事务包两步）

**处理：** 查库确认该条记录 `status`；人工改为 `rejected` 或修补偿逻辑（先 rejected 校验，再 `$inc` 余额，同一 `withTransaction`）。

---

## 5. 链上成功但接口报 500，用户钱已到账

**现象：** `withdraw()` 成功，`updateOne(paid)` 失败，返回「数据库更新失败」。

**正确行为：** **不要**在此时加回余额（钱已打出）。

**处理：**

1. 用 `transferdata.txHash` 人工把记录改为 `paid`
2. 或写定时任务扫描「有 txHash 但仍是 pending」的记录（后续增强）

---

## 6. `ReferenceError: rejected is not defined` 或补偿逻辑错乱

**原因：** 在 `updateOne` 之前就用了 `rejected.modifiedCount`；或 `try` 内 `const transferdata` 遮蔽外层变量。

**对照：** [examples.md — 示例 5](examples.md) 完整补偿块。

---

## 7. HTTP 429 但 body 的 `code` 不是 429

**原因：** `res.status(402)` 与 `code: 400` 混用。

**规范：** `res.status(X)` 与 `json({ code: X })` 必须相同。

---

## 快速对照表

| 症状 | 优先查 |
|------|--------|
| 事务一用就崩 | replica set |
| 重复提现 | 唯一索引 + Model + 11000 |
| 刷接口不限 | withdrawLimiter 挂载 + max |
| pending 卡死 | 补偿事务是否完整成功 |
| 链上成功库失败 | 勿加回余额，按 txHash 补 paid |
