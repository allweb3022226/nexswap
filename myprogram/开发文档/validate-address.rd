# Changelly 地址校验（中文翻译）

原文页面：`Validate address`  
接口方法：`validateAddress`

---

## 1. 功能说明

`validateAddress` 用于校验某个币种下的钱包地址是否有效。  
对于部分币种，除地址外还可以额外校验 `extraId`。

> 说明：`extraId` 不是地址校验的必填项。  
但如果你希望同时校验 `extraId`，文档中列出的支持币种包括：

- EOS
- IOST
- STEEM
- STX
- XLM
- XRP

---

## 2. HTTP 请求

- 方法：`POST`
- 路径：`/v2/#validateAddress`

---

## 3. 请求格式

需要使用 JSON-RPC 2.0 请求体，并通过认证请求头（`X-Api-Key`、`X-Api-Signature`）。

### 3.1 `params` 字段说明

- `currency`（string，必填）：币种 ticker（小写）
- `address`（string，必填）：钱包地址
- `extraId`（string，可选）：附加标识

### 3.2 请求示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "method": "validateAddress",
  "params": {
    "currency": "eos",
    "address": "<<eos address>>",
    "extraId": "<<eos extraId>>"
  }
}
```

---

## 4. 响应格式

`result` 为对象：

- `result`（boolean）：地址是否有效，`true` 表示有效
- `message`（string）：错误信息，仅在地址无效时返回

### 4.1 响应示例

```json
{
  "jsonrpc": "2.0",
  "id": "test",
  "result": {
    "result": false,
    "message": "Invalid address"
  }
}
```

---

## 5. 错误码（文档摘要）

- `-32600`：请求频率超限（超过每秒请求限制）
- `-32602`：参数无效
- `-32603`：内部错误（通常为服务端问题）

---

## 6. 接入建议

1. 用户提交地址后先调用 `validateAddress`，通过后再允许下单。  
2. 对支持 `extraId` 的币种（如 XRP/XLM）在前端显式提示并同步校验。  
3. 当 `result=false` 时优先透出 `message` 给用户，减少无效重试。  
4. 下单接口仍需做后端兜底校验，避免仅依赖前端校验。  
5. 地址校验失败建议记录日志（币种、地址格式、时间）便于排查。

