# 新手示例

## 示例 1：只读 GET（最简单）

```javascript
router.get('/items', checkToken, async function (req, res) {
  try {
    const userId = req.user._id;
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

    const rows = await SomeModel.find({ userId })
      .select('field1 field2 createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      code: 200,
      msg: '查询成功',
      data: rows,
    });
  } catch (err) {
    return res.status(500).json({ code: 500, msg: '查询失败', data: null });
  }
});
```

要点：需要登录用 `checkToken`；查询用 `.lean()`；整段包 `try/catch`。

---

## 示例 2：写操作 POST 步骤骨架（照着填空）

```javascript
router.post('/action', checkToken, actionLimiter, async function (req, res) {
  const userId = req.user._id;
  const { fieldA, fieldB } = req.body || {};

  //1.解构 — 已在上面
  //2.规范化
  const a = fieldA != null ? String(fieldA).trim() : '';
  const b = fieldB != null ? String(fieldB).trim() : '';
  //3.必填
  if (!a || !b) return res.status(400).json({ code: 400, msg: '...' });
  //4.类型范围
  const num = Number(b);
  if (!Number.isFinite(num) || num < 1) return res.status(400).json({ code: 400, msg: '...' });
  //5.业务规则
  //6.查用户/资源
  //7.防重复 inFlight（如需要）
  //8.事务：扣款 + 写记录
  //9.外部调用（链上等，事务外）
  //10.更新 paid / 返回 200
});
```

---

## 示例 3：`null` / `undefined` / 空字符串 区别

| 输入 | `field != null` | `String(field).trim()` | `!x` 判空 |
|------|-----------------|------------------------|-----------|
| 不传字段 | false（undefined） | — | — |
| `null` | false | `""` | 空 |
| `""` | true | `""` | 空 |
| `"   "` | true | `""` | 空 |
| `0` | true | `"0"` | 不空 |

习惯：先 `!= null` 转字符串，再 `trim()`，再业务判断。

---

## 示例 4：提现流程一图读懂

```
用户请求
  → 参数 1~5 步校验
  → 有 pending 吗？有 → 429
  → 【事务】扣余额 + 建 pending
  → 链上转账
       失败 → 【补偿事务】rejected + 退余额 → 400
       成功 → 改 paid → 200
```

参考完整代码：`uchange-backend/routes/api/user/Commission.js` POST `/withdraw`。

---

## 示例 5：链上失败补偿 + 链上成功改 paid（完整可复制）

**前提：** 主事务已提交，已有 `withdrawalId`，已扣 `withdrawamount`。

### 5a. 链上转账（单独 try/catch）

```javascript
let transferdata;
try {
  transferdata = await withdraw(transferAmount, withdrawAddress);
} catch (error) {
  console.error('[withdraw] 链上转账失败', { userId, withdrawalId, error: error.message });

  const rollbackSession = await mongoose.startSession();
  try {
    await rollbackSession.withTransaction(async () => {
      // ① 先标 rejected，并校验
      const result = await CommissionWithdrawalModel.updateOne(
        { _id: withdrawalId, status: 'pending' },
        { $set: { status: 'rejected', rejectReason: '链上转账失败' } },
        { session: rollbackSession }
      );
      if (result.modifiedCount !== 1) {
        throw new Error('REJECT_UPDATE_FAILED');
      }

      // ② 再加回余额
      const userUpdate = await UserModel.updateOne(
        { _id: userId },
        { $inc: { availableBalance: withdrawamount } },
        { session: rollbackSession }
      );
      if (userUpdate.modifiedCount !== 1) {
        throw new Error('USER_UPDATE_FAILED');
      }
    });
  } catch (rollbackError) {
    console.error('[withdraw] 补偿失败', { userId, withdrawalId, rollbackError });
    return res.status(500).json({
      code: 500,
      msg: '转账失败且补偿异常，请联系客服',
    });
  } finally {
    await rollbackSession.endSession();
  }

  // ③ 补偿成功，在 withTransaction 外面 return
  return res.status(400).json({
    code: 400,
    msg: '转账失败，余额已退回',
  });
}
```

要点：
- 外层 `let transferdata`，内层 `transferdata = await withdraw(...)`
- 补偿回调里只 `throw`，不要 `return res.json`
- `return` 放在 `withTransaction` **完成后**

### 5b. 链上成功 → 更新 paid（不要放进上面 catch）

```javascript
const paid = await CommissionWithdrawalModel.updateOne(
  { _id: withdrawalId, status: 'pending' },
  { $set: { status: 'paid', txHash: transferdata.txHash } }
);

if (paid.modifiedCount !== 1) {
  console.error('[withdraw] 链上成功但 paid 更新失败', { userId, withdrawalId, transferdata });
  return res.status(500).json({
    code: 500,
    msg: '转账成功但状态更新失败，请联系客服',
    data: transferdata,
  });
}

return res.status(200).json({
  code: 200,
  msg: '提现成功',
  data: transferdata,
});
```

要点：这里失败**不要**加回余额（链上已转出）。

---

## 示例 6：简单写接口（无需链上时简化步骤）

无扣款、无链上时，**不必走 8~10 步全套**，例如「只插入一条记录」：

```javascript
//1~5 参数校验（照旧）
//6 查用户
//8 单条 create 或单事务内一步写库（无外部调用则无需 9、10）
const doc = await SomeModel.create({ userId, ... });
return res.status(200).json({ code: 200, msg: '成功', data: doc });
```

只有「多步写库必须一起成功/失败」时才用 `withTransaction`。

