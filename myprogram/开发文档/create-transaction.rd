# Changelly 创建浮动汇率订单（中文翻译）

原文页面：`Create transaction`  
接口方法：`createTransaction`

---

## 1. 功能说明

调用 `createTransaction` 成功后，会返回：

- 交易唯一 ID（可用于后续状态跟踪）
- 用户打款地址（`payinAddress`）

该方法会创建一组打款地址和收款地址。  
如果用户向同一个地址重复打款（且未重新调用 `createTransaction` 创建新订单），资金会继续按该地址绑定的规则兑换并打到用户收款地址。

> 说明：`amountExpectedTo` 是扣除 `networkFee` 前的预计到账金额。  
实际到账可按：`amountExpectedTo - networkFee` 计算。

---

## 2. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#createTransaction`

---

## 3. 请求格式

需要使用 JSON-RPC 2.0 请求体，并通过认证请求头（`X-Api-Key`、`X-Api-Signature`）。

### 3.1 `params` 字段说明

- `from`（string，必填）：支付币种 ticker（小写）
- `to`（string，必填）：收款币种 ticker（小写）
- `amountFrom`（string，必填）：用户打算支付的金额
- `address`（string，必填）：收款地址
- `extraId`（string，可选）：收款地址附加标识（如币种需要）
- `refundAddress`（string，可选）：退款地址（技术异常时退款）
- `refundExtraId`（string，可选）：退款地址附加标识
- `fromAddress`（string，可选）：用户打款钱包地址
- `fromExtraId`（string，可选）：打款地址附加标识
- `userMetadata`（string，可选）：转义后的 JSON 字符串

---

## 4. 请求示例

### 4.1 带退款地址

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "createTransaction",
  "params": {
    "from": "xlm",
    "to": "xrp",
    "address": "<<valid xrp address>>",
    "extraId": "<<valid xrp extraId>>",
    "amountFrom": "400",
    "refundAddress": "<<valid xlm refund address>>",
    "refundExtraId": "<<valid xlm refund extraId>>"
  }
}
```

### 4.2 不带退款地址

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "createTransaction",
  "params": {
    "from": "eth",
    "to": "xrp",
    "address": "<<valid xrp address>>",
    "extraId": "<<valid xrp extraId>>",
    "amountFrom": "0.0339"
  }
}
```

### 4.3 带 userMetadata

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "createTransaction",
  "params": {
    "from": "eth",
    "to": "xrp",
    "address": "<<valid xrp address>>",
    "extraId": "<<valid xrp extraId>>",
    "amountFrom": "0.0339",
    "userMetadata": "{\"param1\": 50, \"param2\": \"string\", \"param3\": \"50.5189\"}"
  }
}
```

---

## 5. 响应字段说明

`result` 为对象，核心字段如下：

- `id`：交易 ID（可用于 `getStatus`）
- `type`：交易类型，此接口固定为 `float`
- `payinAddress`：用户应打款地址
- `payinExtraId`：打款地址附加标识（若返回且非空，打款时必须携带）
- `payoutAddress`：兑换结果收款地址
- `payoutExtraId`：收款地址附加标识
- `refundAddress`：退款地址
- `refundExtraId`：退款地址附加标识
- `amountExpectedFrom`：预计支付金额（来自请求 `amountFrom`）
- `amountExpectedTo`：预计到账金额（扣网络费前）
- `status`：创建时为 `new`；后续用 `getStatus/getTransactions` 查询时等价为 `waiting`
- `currencyFrom` / `currencyTo`：支付/收款币种
- `createdAt`：创建时间（微秒时间戳）
- `networkFee`：网络手续费（以收款币种计）

> 注意：`trackUrl` 已废弃，建议使用 `getStatus` / `getTransactions` 查询状态与详情。

---

## 6. 响应示例（节选）

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "result": {
    "id": "uzul********97b",
    "type": "float",
    "amountExpectedFrom": "0.0339",
    "status": "new",
    "currencyFrom": "eth",
    "currencyTo": "xrp",
    "amountExpectedTo": "94.525000",
    "payinAddress": "0x375132b5**********1b36691a72",
    "payoutAddress": "rwpMvfxoo**********WDwQyHUW",
    "createdAt": 1667222297000000,
    "networkFee": "0.22155"
  }
}
```

---

## 7. 错误码（文档摘要）

- `-32600`：金额超最大值 / 低于最小值 / 请求频率超限
- `-32602`：币种无效、币种临时不可用、参数无效、地址无效、流动性不足
- `-32603`：服务内部错误 / 地址生成异常

---

## 8. 接入建议

1. 下单前先调用估算接口，确认金额范围与流动性。  
2. 对可能需要 memo/tag 的币种，必须处理 `extraId`。  
3. 创建后保存 `id`、`payinAddress`、`payinExtraId` 到本地订单。  
4. 前端展示预计到账时应扣除 `networkFee`。  
5. 状态跟踪优先用 `getStatus` 高频轮询，状态变化时再拉 `getTransactions` 详情。

