---
name: nexswap-express-api
description: >-
  Nexswap 项目 Express + Mongoose API 路由编写规范（含新手向步骤与术语）。
  适用于编写或审查 routes/api 接口、参数校验、事务、防重复、链上补偿。
  当用户要求按自己的风格写后端、写 Commission 类路由、或提到步骤化、
  早返回、$gte $inc、新手教程时使用。
---

# Nexswap Express API 风格

## 新手先看这里

### 先判断：读接口还是写接口？

| 类型 | 特征 | 要不要事务 | 模板 |
|------|------|------------|------|
| **读（GET）** | 只查数据库，不改数据 | 不要 | 见 [examples.md — 示例 1](examples.md) |
| **写（POST/PUT）** | 改余额、建记录、调链上 | 多步写库时要 | 见下方「写接口 10 步」 |

**新手口诀：**
- 校验失败 → 立刻 `return`，不要继续往下执行
- 改余额 → 用 `$gte + $inc`，不要 `find` 出来再 `set`
- 链上/第三方 → 放在 MongoDB 事务**外面**
- 链上失败 → 用**补偿事务**退钱，不是 `abortTransaction`

### 术语速查（新手）

| 词 | 一句话 |
|----|--------|
| `早返回` | 出错就 `return res.json(...)`，后面代码不跑 |
| `$gte` | 余额大于等于要扣的金额才允许扣 |
| `$inc` | 在数据库里加减数字，防并发覆盖 |
| `modifiedCount` | `updateOne` 改了几条；`1` 表示成功 |
| `session` | 事务通行证，同一事务里的操作都要带 `{ session }` |
| `withTransaction` | 回调里任一步 `throw`，全部回滚 |
| `11000` | 唯一索引冲突，常用于「已有 pending 提现」 |
| `补偿` | 链上失败后，手动 rejected + 加回余额 |
| `inFlight` | 进行中的 `pending` 订单，用来快速拦截重复 |

更多例子见 [examples.md](examples.md)。出问题先查 [troubleshooting.md](troubleshooting.md)。

---

## Agent 对新手用户的额外要求

当用户明显在学习或说「我是新手」时：

1. 按 `//1.` `//2.` … 数字步骤写注释，不要跳步
2. 关键行加**一行**中文解释（不要长篇教程）
3. 先给流程说明，再写代码
4. 写完附上「自检清单」让用户对照
5. 不要把学习笔记贴在源文件底部

---

## 何时使用本 Skill

编写或修改 `uchange-backend/routes/api/**`，尤其是写操作（扣余额、建记录、链上/第三方）及防重复、并发、事务。

---

## 文件结构

```javascript
'use strict';

const router = require('express').Router();
const checkToken = require('../../../middlewares/checkTokenMiddle');
// Model、service、mongoose、限流 require 在顶部，行尾中文注释

router.get('/xxx', checkToken, async function (req, res) { ... });
router.post('/xxx', checkToken, xxxLimiter, async function (req, res) { ... });

module.exports = router;
```

写操作中间件顺序：**checkToken → rateLimiter（如有）→ handler**

---

## 统一响应格式

```javascript
return res.status(HTTP).json({ code: HTTP, msg: '中文说明', data: payload });
```

| HTTP | 场景 |
|------|------|
| 200 | 成功 |
| 400 | 参数错、余额不足、链上失败且已补偿 |
| 404 | 用户/资源不存在 |
| 429 | 重复提现、限流 |
| 500 | 事务失败、补偿失败、链上成功但 DB 未更新 |

**HTTP status 与 body `code` 必须一致。** 禁止把 `error` 对象返回前端。

---

## 写接口 10 步（照着写）

```
//1.解构        — req.body、req.user._id
//2.规范化      — String().trim()、toUpperCase()
//3.必填        — 有没有传
//4.类型范围    — Number.isFinite、最小值
//5.业务规则    — 地址格式、network 枚举
//6.查库预检    — 用户存在（余额预检可选）
//7.防重复      — inFlight / 限流（写操作）
//8.事务        — $gte+$inc 扣款 + create 记录
//9.外部调用    — withdraw() 等，事务外单独 try/catch
//10.收尾       — updateOne(paid) 或补偿后 return
```

### 参数规范化（第 2 步）模板

```javascript
const text = field != null ? String(field).trim() : '';
const num = Number(amountText);
if (!Number.isFinite(num)) { /* 400 */ }
```

---

## 读接口模板（GET）

```javascript
router.get('/xxx', checkToken, async function (req, res) {
  try {
    const userId = req.user._id;
    // 构建 filter、分页
    const rows = await Model.find(filter).select('...').sort({ createdAt: -1 }).lean();
    return res.status(200).json({ code: 200, msg: '查询成功', data: rows });
  } catch (err) {
    return res.status(500).json({ code: 500, msg: '查询失败', data: null });
  }
});
```

---

## MongoDB 原子扣款

```javascript
const deduct = await UserModel.updateOne(
  { _id: userId, availableBalance: { $gte: amount } },
  { $inc: { availableBalance: -amount } },
  { session }
);
if (deduct.modifiedCount !== 1) {
  const err = new Error('余额不足');
  err.code = 'INSUFFICIENT_BALANCE';
  throw err;
}
```

---

## 事务模板

```javascript
const session = await mongoose.startSession();
let recordId = null;
try {
  await session.withTransaction(async () => {
    // 扣款 + create([{...}], { session })
    const [record] = await Model.create([{ ... }], { session });
    recordId = record._id;
  });
} catch (error) {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    return res.status(400).json({ code: 400, msg: '余额不足' });
  }
  const dup = error.code ?? error.cause?.code;
  if (dup === 11000 || dup === 11001) {
    return res.status(429).json({ code: 429, msg: '有一笔正在处理中，请稍后再试' });
  }
  return res.status(500).json({ code: 500, msg: '操作失败' });
} finally {
  await session.endSession();
}
```

**记住：** 事务里 `create` 用 `create([{ ... }], { session })`，不是 `create({ ... }, { session })`。

---

## 防重复（三层）

1. 限流 `xxxLimiter`（`middlewares/rateLimit.js`，需 `windowMs` + `max` + export）
2. 预检 `findOne({ userId, status: 'pending' })`
3. Model 部分唯一索引 + catch `11000`

---

## 外部调用与补偿

链上/第三方**不能**进 MongoDB 事务。完整补偿 + `paid` 代码见 [examples.md — 示例 5](examples.md)。

```javascript
let transferdata;
try {
  transferdata = await withdraw(transferAmount, address);  // 外层 let，内层赋值
} catch (error) {
  // 补偿事务：先 rejected + modifiedCount → 再加余额（见 examples 示例 5）
  return res.status(400).json({ code: 400, msg: '转账失败，余额已退回' });
}
// 单独更新 paid，失败不加回余额
```

补偿 `withTransaction` 回调里**不要** `return res.json(...)`，应在回调**外面** return。

---

## 状态机

`pending` → `paid`（成功） / `rejected`（失败）。更新时 where 带 `status: 'pending'`。

---

## 写完自检清单（新手必对）

```
[ ] 每步校验失败都 return 了？
[ ] 改余额用 $gte + $inc，且看了 modifiedCount？
[ ] 多步写库在同一个 withTransaction？
[ ] 所有写操作都带了 { session }？
[ ] finally 里 session.endSession()？
[ ] 链上调用在事务外？
[ ] withdraw 的 catch 里没有 updateOne(paid)？
[ ] 补偿先改 rejected 再 $inc 加余额？
[ ] HTTP status 和 body.code 一致？
[ ] 没把 error 对象返回给前端？
[ ] 写操作挂了 checkToken（+ 限流如需要）？
```

---

## 常见错误

| 错误 | 正确 |
|------|------|
| try 内 `const transferdata` | 外层 `let transferdata =` 赋值 |
| withdraw 与 paid 同一 catch | 分开 |
| 补偿里变量未定义就用 | 先 `const result = await updateOne` |
| return res 写在 withTransaction 回调内 | 回调外 return |
| 链上成功却走补偿 | 仅 withdraw throw 时补偿 |

---

## 参考实现

- 写操作完整范例：`uchange-backend/routes/api/user/Commission.js` — `POST /withdraw`
- 读操作范例：同文件 — `GET /commissions`
- 新手示例集：[examples.md](examples.md)（含补偿事务完整代码 **示例 5**）
- 常见问题排查：[troubleshooting.md](troubleshooting.md)
