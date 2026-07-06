# Changelly 查询交易状态（中文翻译）

原文页面：`Get status`  
接口方法：`getStatus`

---

## 1. 功能说明

通过 `createTransaction` 或 `createFixTransaction` 返回的交易 ID，可调用 `getStatus` 查询该笔兑换的当前状态，用于：

- 通知用户进度
- 客服/风控排查
- 前端轮询展示状态

---

## 2. 交易状态说明

- `waiting`：等待用户打款。功能上等价于创建交易时返回的 `new`，但通过 `getStatus`/`getTransactions` 查询时会显示为 `waiting`。
- `confirming`：已收到打款，等待区块确认数满足要求。
- `exchanging`：确认完成，正在兑换中。
- `sending`：正在向收款地址发币。
- `finished`：已成功打款到收款地址。
- `failed`：交易失败（常见原因：金额低于最小值），建议联系支持并提供交易 ID。
- `refunded`：兑换失败，资金已退回用户钱包（需用户提供退款地址）。
- `hold`：因 AML/KYC 流程被暂缓处理。
- `overdue`：浮动汇率交易在限定时间内未打款。
- `expired`：固定汇率交易在限定时间内未打款。

> 注意：Changelly 不会直接联系合作方终端用户。  
若状态为 `hold`，需要由 API 合作方引导用户联系 Changelly 安全团队并完成 KYC 等流程。

---

## 3. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#getStatus`

---

## 4. 请求格式

需要使用 JSON-RPC 2.0 请求体，并通过认证请求头（`X-Api-Key`、`X-Api-Signature`）。

### 4.1 `params` 字段

- `id`（string，必填）：交易 ID

### 4.2 请求示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getStatus",
  "params": {
    "id": "pgj********2minj"
  }
}
```

---

## 5. 响应格式

`result` 为字符串，表示当前交易状态。

### 5.1 响应示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "result": "waiting"
}
```

---

## 6. 错误码（文档摘要）

- `-32600`：请求频率超限（超过每秒请求限制）
- `-32602`：参数无效（如 `id` 非法）
- `-32603`：内部错误（通常为服务端问题）

---

## 7. 接入建议

1. 创建订单后先提示用户打款信息，再轮询 `getStatus`。  
2. 前端状态机建议覆盖：`waiting -> confirming -> exchanging -> sending -> finished`。  
3. 对 `failed` / `refunded` / `hold` / `overdue` / `expired` 做明确文案与客服指引。  
4. 若需完整交易详情，配合 `getTransactions` 一起使用。  
5. 轮询频率建议做退避，避免触发频控（如 2s -> 4s -> 8s）。

