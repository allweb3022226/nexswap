# Changelly 固定汇率估算（中文翻译）

原文页面：`Estimate fixed rate exchange`  
接口方法：`getFixRateForAmount`

---

## 1. 功能说明

该方法用于根据指定金额返回**固定汇率估算结果**。  
与 `getFixRate` 的主要区别是：`getFixRateForAmount` 需要额外传入 `amountFrom` 或 `amountTo` 来计算固定兑换结果。

> 注意：在请求固定汇率前，建议先调用 `getPairsParams` 获取当前交易对可兑换的最小/最大金额，确保请求金额在有效范围内，否则会报错。

> 警告：`amountFrom` 和 `amountTo` 虽然在字段定义中是可选项，但**业务上必须二选一**。  
如果两个都不传，或两个都传，都会返回错误。

---

## 2. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#getFixRateForAmount`

---

## 3. 请求格式

需要使用 JSON-RPC 2.0 请求体，并通过签名认证请求头（`X-Api-Key`、`X-Api-Signature`）。

### 3.1 params 传参规则

`params` 支持以下形式：

1. 传对象（单交易对）  
2. 传数组且只含 1 个对象（单交易对）  
3. 传对象数组（多交易对）

文档提示：该接口应使用数组形式传参；即使只请求 1 组交易对，也建议传 `[{}]`。

### 3.2 params 字段说明

- `from` (string, 必填): 支付币种 ticker（小写）
- `to` (string, 必填): 收款币种 ticker（小写）
- `amountFrom` (string, 可选): 用户要支付的金额
- `amountTo` (string, 可选): 用户希望收到的金额
- `userMetadata` (string, 可选): 转义后的 JSON 字符串（如需启用请联系 Changelly）

---

## 4. 请求示例

### 4.1 普通请求

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getFixRateForAmount",
  "params": [
    {
      "from": "eth",
      "to": "btc",
      "amountFrom": "5.2"
    },
    {
      "from": "btc",
      "to": "eth",
      "amountTo": "2.25"
    }
  ]
}
```

### 4.2 带 userMetadata 的请求

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "getFixRateForAmount",
  "params": [
    {
      "from": "eth",
      "to": "btc",
      "amountFrom": "5.2",
      "userMetadata": "{\"param1\": 50, \"param2\": \"string\", \"param3\": \"50.5189\"}"
    },
    {
      "from": "btc",
      "to": "eth",
      "amountTo": "2.25",
      "userMetadata": "{\"param1\": 50, \"param2\": \"string\", \"param3\": \"50.5189\"}"
    }
  ]
}
```

---

## 5. 响应说明

响应中 `result` 是数组，每一项包含固定汇率估算数据：

- `id`：汇率 ID（有效期 1 分钟），创建固定汇率订单时需要传 `rateId`
- `result`：扣除网络费前的兑换汇率
- `from` / `to`：交易对币种
- `networkFee`：网络手续费（以收款币种计价）
- `max` / `min`：可兑换范围
- `maxFrom` / `minFrom`：支付方向金额上下限
- `maxTo` / `minTo`：收款方向金额上下限
- `amountFrom`：本次预计支付金额
- `amountTo`：本次预计收款金额（固定汇率）
- `expiredAt`：汇率过期时间（Unix 秒级时间戳，10 位）

> 说明：要计算用户最终到账金额，需结合业务逻辑从预估金额中扣除网络费。

---

## 6. 响应示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "result": [
    {
      "id": "f4dd43106d63b65b88955a0b36******ffb7a8480dd32e799431177f",
      "result": "0.02556948",
      "networkFee": "0.000175",
      "from": "eth",
      "to": "btc",
      "max": "50.000000000000000000",
      "maxFrom": "50.000000000000000000",
      "maxTo": "1.27847400",
      "min": "0.148414210000000000",
      "minFrom": "0.148414210000000000",
      "minTo": "0.00379488",
      "amountFrom": "5.2",
      "amountTo": "0.34047438",
      "expiredAt": 1664890979
    }
  ]
}
```

---

## 7. 错误码（文档摘要）

- `-32600`：请求频率超限（超过每秒请求限制）
- `-32602`：金额不合法（超出最小/最大范围）
- `-32602`：币种不可用/未找到/参数无效
- `-32603`：内部错误（通常为服务端问题）

---

## 8. 接入要点（落地建议）

1. `from`、`to` 必填，且统一转为小写。  
2. `amountFrom` 与 `amountTo` 必须二选一。  
3. 建议始终按数组传 `params`。  
4. 下单前检查 `expiredAt`，过期需重新估算获取新 `id`。  
5. 固定汇率下单时使用本接口返回的 `id` 作为 `rateId`。

