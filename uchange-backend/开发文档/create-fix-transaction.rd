# Changelly 创建固定汇率订单（中文翻译）

原文页面：`Create fixed rate transaction`  
接口方法：`createFixTransaction`

---

## 1. 功能说明

调用 `createFixTransaction` 成功后，会返回：

- 交易唯一 ID（可用于后续查状态）
- 用户打款地址（`payinAddress`）

> 说明：`amountExpectedTo` 是扣除 `networkFee` 之前的预估到账金额。  
最终到账金额应按：`amountExpectedTo - networkFee` 计算。

---

## 2. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#createFixTransaction`

---

## 3. 请求格式

需要使用 JSON-RPC 2.0 请求体。

> 警告：`amountFrom` 与 `amountTo` 在字段表里是可选，但业务上必须二选一。  
如果两个都不传，或两个都传，会报错。

### 3.1 params 字段说明

- `from` (string, 必填)：支付币种 ticker（小写）
- `to` (string, 必填)：收款币种 ticker（小写）
- `rateId` (string, 必填)：来自 `getFixRate` / `getFixRateForAmount` 的汇率 ID
- `address` (string, 必填)：收款地址
- `amountFrom` (string, 可选)：用户支付金额
- `amountTo` (string, 可选)：用户希望收到金额
- `extraId` (string, 可选)：收款地址附加标识（如币种需要）
- `refundAddress` (string, 必填)：退款地址（币种需与 `from` 一致）
- `refundExtraId` (string, 可选)：退款地址附加标识
- `fromAddress` (string, 可选)：用户支付钱包地址
- `fromExtraId` (string, 可选)：支付地址附加标识
- `userMetadata` (string, 可选)：转义后的 JSON 字符串

---

## 4. 请求示例

### 4.1 普通请求

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "createFixTransaction",
  "params": {
    "from": "eth",
    "to": "xrp",
    "address": "rwpMvf*************PQqWDwQyHUW",
    "extraId": "209****48",
    "amountFrom": "0.2",
    "rateId": "f3dd48106a63b*********b7ab5413d32c7b96301a7e83",
    "refundAddress": "0x576ea9d3**********3d3fd5f1499a0"
  }
}
```

### 4.2 带 userMetadata 的请求

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "createFixTransaction",
  "params": {
    "from": "eth",
    "to": "xrp",
    "address": "rwpMvf*************PQqWDwQyHUW",
    "extraId": "209****48",
    "amountFrom": "0.2",
    "rateId": "f3dd48106a63b*********b7ab5413d32c7b96301a7e83",
    "refundAddress": "0x576ea9d3**********3d3fd5f1499a0",
    "userMetadata": "{\"param1\": 50, \"param2\": \"string\", \"param3\": \"50.5189\"}"
  }
}
```

---

## 5. 响应字段说明

`result` 为对象，主要字段：

- `id`：交易 ID，可用于 `getStatus`
- `type`：交易类型，固定为 `fixed`
- `payinAddress`：用户应打款到的地址
- `payinExtraId`：打款地址附加标识（若返回且非空，用户打款必须带上）
- `payoutAddress`：兑换结果收款地址
- `payoutExtraId`：收款地址附加标识
- `refundAddress`：退款地址
- `refundExtraId`：退款地址附加标识
- `amountExpectedFrom`：预计支付金额
- `amountExpectedTo`：预计到账金额（扣网络费前）
- `status`：创建时固定为 `new`（在查询接口中等价 `waiting`）
- `payTill`：用户需要完成支付的截止时间
- `currencyFrom` / `currencyTo`：支付/收款币种
- `createdAt`：创建时间（微秒时间戳）
- `networkFee`：网络手续费（以收款币种计）

> 注意：`trackUrl` 字段已废弃，请改用 `getStatus` / `getTransactions`。

---

## 6. 响应示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "result": {
    "id": "149a****m90",
    "type": "fixed",
    "status": "new",
    "payTill": "2022-10-31T16:41:55.000000271+00:00",
    "currencyFrom": "btc",
    "currencyTo": "eth",
    "payinExtraId": null,
    "payoutExtraId": null,
    "refundAddress": "1Bvjij5653y9r********QBPzTZpb",
    "amountExpectedFrom": "1.00000000",
    "amountExpectedTo": "32.277489930000000000",
    "payinAddress": "3EkyEjzs********vZ95AyTM",
    "payoutAddress": "0xeee031413*******B8Cf5E3DFc214",
    "createdAt": 1664894262000000,
    "networkFee": "0.000515"
  }
}
```

---

## 7. 错误码（文档摘要）

- `-32600`：超出最大金额
- `-32602`：币种不可用 / 参数无效 / 地址无效 / 退款地址无效
- `-32602`：`rateId` 过期或已使用（需重新调用 `getFixRateForAmount` 获取新 `rateId`）
- `-32603`：服务内部错误

---

## 8. 接入要点（落地建议）

1. 创建订单前先调用固定汇率估算，拿到最新 `rateId`。  
2. `amountFrom` 和 `amountTo` 严格二选一。  
3. `refundAddress` 为固定汇率下单必填。  
4. 下单后给前端返回 `payinAddress`、`payinExtraId`、`payTill`，用于引导用户打款。  
5. 用 `amountExpectedTo - networkFee` 作为净到账展示值。

