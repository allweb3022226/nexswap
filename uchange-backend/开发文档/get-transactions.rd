# Changelly 查询交易列表（中文翻译）

原文页面：`Get transactions`  
接口方法：`getTransactions`

---

## 1. 功能说明

`getTransactions` 用于查询交易记录。  
你可以使用 `createTransaction` / `createFixTransaction` 返回的交易 `id` 来精确查询，也可以结合筛选条件做列表查询，优化用户体验。

---

## 2. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#getTransactions`

---

## 3. 请求格式

需要使用 JSON-RPC 2.0 请求体，并通过认证请求头（`X-Api-Key`、`X-Api-Signature`）。

### 3.1 `params` 字段说明

- `id`（string 或 string[]，可选）：交易 ID，数组最大长度 10
- `status`（string 或 string[]，可选）：交易状态
- `currency`（string 或 string[]，可选）：支付币种 ticker（小写），数组最大长度 10
- `address`（string 或 string[]，可选）：支付地址，数组最大长度 10
- `payoutAddress`（string 或 string[]，可选）：收款地址，数组最大长度 10
- `extraId`（string，可选）：支付地址附加标识（如币种需要）
- `since`（integer，可选）：16 位微秒时间戳，筛选 `createdAt >= since`
- `before`（integer，可选）：16 位微秒时间戳，筛选 `createdAt < before`
- `limit`（integer，可选）：返回条数，最大 100，默认 10
- `offset`（integer，可选）：分页游标

---

## 4. 请求示例

### 4.1 多条件筛选

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getTransactions",
  "params": {
    "currency": "xrp",
    "address": "<<payin address to search>>",
    "payoutAddress": "<<payout address to search>>",
    "extraId": "<<payin extraId to search>>",
    "limit": 10,
    "offset": 10,
    "since": 1483290569942384,
    "before": 1483290579950900
  }
}
```

### 4.2 按单个交易 ID 查询

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getTransactions",
  "params": {
    "id": "ahvt********dnfo"
  }
}
```

### 4.3 数组筛选（id/currency/status）

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getTransactions",
  "params": {
    "id": ["xln3********ms8im", "tr4g3********zk4t4", "484ec********pln5"],
    "currency": ["xrp", "eth"],
    "status": ["finished", "sending"]
  }
}
```

---

## 5. 响应字段说明（`result` 数组项）

- `id`：交易 ID（可用于 `getStatus`）
- `createdAt`：创建时间（微秒时间戳）
- `type`：交易类型，`float` / `fixed`
- `moneyReceived`：Changelly 收到用户打款时间（微秒）；未收到时为 `0`
- `moneySent`：Changelly 向用户出款时间（微秒）；未出款时可能不返回
- `rate`：当前汇率
- `payinConfirmations`：打款确认数
- `status`：交易状态
- `currencyFrom` / `currencyTo`：支付币种 / 收款币种
- `payinAddress`：用户打款地址
- `payinExtraId`：打款地址附加标识（若返回且非空，打款必须带上）
- `payinExtraIdName`：打款附加标识名称（如 XRP 的 Destination Tag）
- `payinHash`：打款交易哈希
- `payoutAddress`：出款地址
- `payoutExtraId`：出款地址附加标识
- `payoutExtraIdName`：出款附加标识名称
- `payoutHash`：出款交易哈希
- `payoutHashLink`：出款区块浏览器链接
- `refundAddress`：退款地址
- `refundExtraId`：退款地址附加标识
- `refundHash`：退款交易哈希（为 `null` 时通常不返回）
- `refundHashLink`：退款区块浏览器链接（为 `null` 时通常不返回）
- `amountExpectedFrom`：创建订单时的预计支付金额
- `amountExpectedTo`：预计收款金额（扣网络费前）
- `amountFrom`：实际支付金额
- `amountTo`：实际到账到 `payoutAddress` 的金额
- `networkFee`：网络手续费（以收款币种计）
- `changellyFee`：Changelly 手续费百分比
- `apiExtraFee`：你的 API 额外手续费百分比
- `totalFee`：总手续费（以收款币种计）
- `canPush`：交易停止后是否可 push
- `canRefund`：交易停止后是否可退款
- `payTill`：支付截止时间（仅固定汇率交易返回）

> 注意：`trackUrl` 已废弃。请使用 `getTransactions` / `getStatus` 查询实时状态。

---

## 6. 错误码（文档摘要）

- `-32600`：请求频率超限（超过每秒请求限制）
- `-32603`：内部错误（通常为服务端问题）

---

## 7. 接入建议

1. 详情页优先按 `id` 精确查询。  
2. 列表页用 `since` + `before` + `limit` + `offset` 做分页。  
3. 字段存在“可选返回”（如 `moneySent`、`refundHash`），前端要做空值兼容。  
4. 固定汇率场景可展示 `payTill` 做支付倒计时。  
5. 用户净到账展示可使用 `amountTo`（实际值）而不是 `amountExpectedTo`（预估值）。

