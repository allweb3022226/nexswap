# Changelly Exchange API v2 开发文档（中文整理版）

> 本文按官方文档导航结构整理为中文，便于后端开发落地。  
> 官方原文入口：[Introduction | Changelly Exchange API v2](https://docs.changelly.com/)

---

## 1. Introduction（简介）

- Changelly Exchange API v2 是一套白标加密货币兑换 API。
- v2 在速度、安全性和灵活性上优于旧版。
- 估价和限额必须与 v2 交易方法配套使用：
  - 由 v2 估价得到的结果，只能用于 v2 的 `createTransaction` / `createFixTransaction`。
- 集成必须放在后端，不要在前端直接调用，避免 API 凭据泄露。

### 1.1 接入前准备

1. 阅读文档并确认使用场景。
2. 生成 RSA 公私钥对（建议 2048 位）。
3. 私钥仅存后端安全环境，不可泄露。
4. 在 Changelly 注册账号。
5. 向官方提交信息以开通 API：
   - 账号邮箱
   - Public API key
   - Public API key Base64

### 1.2 额外费率（API Extra Fee）

- 可配置你自己的附加费率（例如 0.5%）。
- 通常需要联系官方支持开通。
- 相关收益可通过交易查询接口/后台统计查看。

---

## 2. Usage（典型调用流程）

官方推荐的兑换流程可概括为：

1. 查询可用币种：`getCurrencies` / `getCurrenciesFull`
2. 获取估价：
   - 浮动汇率：`getExchangeAmount`
   - 固定汇率：`getFixRateForAmount`
3. 校验收款地址：`validateAddress`
4. 创建交易：
   - 浮动：`createTransaction`
   - 固定：`createFixTransaction`
5. 用户向 payin 地址打币
6. 用 `getStatus` / `getTransactions` 跟踪交易状态

---

## 3. Development（开发规范）

### 3.1 协议（Protocol）

- API 使用 **JSON-RPC 2.0**。
- 请求体通常包含：
  - `jsonrpc`: `"2.0"`
  - `id`: 客户端自定义请求 ID（建议唯一）
  - `method`: 方法名
  - `params`: 参数对象或数组（方法而定）

### 3.2 鉴权（Authentication）

每个请求都需要以下 Header：

- `X-Api-Key`
- `X-Api-Signature`

核心逻辑：

1. 用私钥对完整请求体字符串做 `RSA-SHA256` 签名（Base64）。
2. 使用公钥计算 API Key（官方规范下生成并登记）。
3. 将 key/signature 放入 Header 后调用 `https://api.changelly.com/v2`。

### 3.3 密钥管理（Generate Keys）

- 私钥只在后端使用，不要写进前端代码或公开仓库。
- 推荐把私钥放在环境变量或密钥管理服务，不要硬编码到 `config.js`。

### 3.4 调试（Postman）

- 可使用 Postman + 预请求脚本构造签名，快速验证 JSON-RPC 请求是否正确。

### 3.5 错误处理（Errors）

- 响应遵循 JSON-RPC 错误结构（`error.code` / `error.message`）。
- 常见错误：
  - `-32600`：请求格式或速率限制问题（常见为超限）
  - `-32601`：方法不存在
  - `-32602`：参数错误
  - `-32603`：内部错误

---

## 4. Currencies（币种与网络）

### 4.1 `getCurrencies`

- 返回简版币种列表（更轻量）。
- 常用于快速下拉选择场景。

### 4.2 `getCurrenciesFull`（重点）

- 返回包含状态、网络、确认数、图标、通知等完整币种信息。
- 即使币种被禁用，也可能返回，但 `enabled=false`。

#### 4.2.1 请求示例

```json
{
  "jsonrpc": "2.0",
  "id": "currencies-1",
  "method": "getCurrenciesFull",
  "params": {}
}
```

#### 4.2.2 字段说明（核心）

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | string | 币种名称 |
| `ticker` | string | 币种代码 |
| `fullname` / `fullName` | string | 全称（实际线上字段为准） |
| `enabled` | boolean | 是否总体可兑换 |
| `enabledFrom` | boolean | 是否可作为付款币 |
| `enabledTo` | boolean | 是否可作为收款币 |
| `fixRateEnabled` | boolean | 是否支持固定汇率 |
| `payinConfirmations` | integer | 入账确认数 |
| `extraIdName` | string | Memo/Tag 名称（需要时返回） |
| `addressUrl` | string | 地址浏览器模板 |
| `transactionUrl` | string | 交易浏览器模板 |
| `image` | string | 图标 URL |
| `fixedTime` | number | 固定汇率支付时限（毫秒） |
| `contractAddress` | string | 合约地址（代币场景） |
| `protocol` | string | 协议（默认模式） |
| `blockchain` | string | 链标识（默认模式） |
| `blockchainPrecision` | integer | 链精度 |
| `notifications` | object | 提示信息 |
| `notifications.payin` | string | 付款提示 |
| `notifications.payout` | string | 收款提示 |
| `coin` | string | 代币符号（coin+network 模式） |
| `network` | string | 网络名称（coin+network 模式） |

### 4.3 `getPairs`（可用交易对）

- 可用于限制前端只展示可兑换交易对。
- 建议与 `enabledFrom` / `enabledTo` 结合过滤。

---

## 5. Limits（限额与限流）

### 5.1 请求速率限制

- 常见公开限制：约 **10 rps**（每秒请求数）。
- 超限时常见错误：`-32600`。

### 5.2 交易金额上下限

- 可按交易对与模式拿到 `min/max` 区间。
- 固定和浮动汇率的上下限可能不同。

### 5.3 已弃用方法

- `getPairsParams`（deprecated）
- `getMinAmount`（deprecated）

建议改用：

- 固定汇率：`getFixRateForAmount`
- 浮动汇率：`getExchangeAmount`

---

## 6. Floating Rate Transactions（浮动汇率交易）

### 6.1 `getExchangeAmount`

- 作用：根据交易对和输入金额估算输出。
- 支持单组或多组参数请求。
- 结果通常包含：
  - 预计到账数量（未扣除网络费前）
  - 网络费
  - 上下限信息（视接口返回而定）

### 6.2 `createTransaction`

- 创建浮动汇率订单，返回：
  - 交易 ID
  - 用户打币地址（payin）
- 常用参数：
  - `from`, `to`, `amountFrom`, `address`
  - 可选：`extraId`, `refundAddress`, `fromAddress`, `userMetadata` 等

---

## 7. Fixed Rate Transactions（固定汇率交易）

### 7.1 `getFixRateForAmount`（推荐）

- 输入 `amountFrom` 或 `amountTo` 获取固定汇率报价。
- 返回 `rateId`（通常时效较短，常见约 1 分钟）。

### 7.2 `getFixRate`（已弃用）

- 老方法，建议迁移到 `getFixRateForAmount`。

### 7.3 `createFixTransaction`

- 必须使用有效 `rateId` 创建固定汇率交易。
- 关键参数：
  - `from`, `to`, `rateId`, `address`, `refundAddress`
  - `amountFrom` 与 `amountTo` 通常二选一
- 说明：
  - `amountExpectedTo` 常表示扣网络费前预估值
  - 实际到账要结合 `networkFee` 计算

---

## 8. Transaction Info（交易查询）

### 8.1 `getStatus`

- 用交易 ID 查询单笔状态。
- 常见状态包括：
  - `waiting`
  - `confirming`
  - `exchanging`
  - `sending`
  - `finished`
  - `failed`
  - `refunded`
  - `hold`（可能触发 AML/KYC）
  - `overdue`
  - `expired`

### 8.2 `getTransactions`

- 支持按多条件筛选历史订单：
  - `id`, `status`, `currency`, 地址、时间范围等
- 支持分页（`limit` / `offset`）。

---

## 9. Address Validation（地址校验）

### 9.1 `validateAddress`

- 校验指定币种地址是否合法。
- 典型参数：
  - `currency`
  - `address`
  - `extraId`（部分币种可选）
- 典型返回：
  - `result: true/false`
  - 非法时可能返回 `message`

---

## 10. Migration from API v1（v1 升级到 v2）

### 10.1 必做变更

1. 更换请求地址到 `https://api.changelly.com/v2`
2. 切换到 v2 鉴权方案（密钥 + 签名）
3. 更新请求/响应字段适配

### 10.2 常见差异

- `createTransaction` / `createFixTransaction`：
  - 增加：`fromAddress`, `fromExtraId`, `userMetadata`
  - 移除或变化：部分旧手续费字段
  - 增加：`networkFee` 等
- `getTransactions`：
  - 增加更多过滤参数与返回字段
- 弃用方法迁移：
  - `getPairsParams` / `getMinAmount` -> 新估价接口
  - `getFixRate` -> `getFixRateForAmount`

---

## 11. DeFi Swap API（模块入口）

- 官方将 DeFi 相关能力独立为一个文档分组。
- 通常包含：
  - DeFi 概览
  - DeFi 鉴权
  - 字典/数据结构定义
  - 执行参考与示例

---

## 12. 对接实施建议（项目落地）

### 12.1 服务端架构建议

1. 独立 `changellyService` 负责签名与请求。
2. `routes/api` 只做参数校验和权限控制。
3. 统一重试与退避策略（限流/网络抖动）。

### 12.2 币种同步建议（与你项目直接相关）

1. 定时调用 `getCurrenciesFull`。
2. 用 `bulkWrite + upsert` 更新 `tokeninfo` 集合。
3. 同步时间戳字段 `lastSyncedAt`。
4. 对本轮未返回币种做降级标记（如 `enabled=false`）。
5. 前端只展示 `enabledFrom/enabledTo` 合法组合。

### 12.3 安全建议

- 不要把私钥放进仓库代码或 `config.js`。
- 用环境变量或密钥管理服务。
- 泄露后应立即轮换密钥。

---

## 13. 官方链接（原文）

### 总入口

- [Introduction | Changelly Exchange API v2](https://docs.changelly.com/)

### Usage

- [Usage | Changelly Exchange API v2](https://docs.changelly.com/category/usage)
- [Use Case | Changelly Exchange API v2](https://docs.changelly.com/usage/use-case)
- [FAQ | Changelly Exchange API v2](https://docs.changelly.com/usage/faq)

### Development

- [Protocol | Changelly Exchange API v2](https://docs.changelly.com/development/protocol)
- [Authentication | Changelly Exchange API v2](https://docs.changelly.com/development/authentication)
- [Using Postman with our API | Changelly Exchange API v2](https://docs.changelly.com/development/postman)
- [Errors | Changelly Exchange API v2](https://docs.changelly.com/development/errors)
- [Generate the private and public keys pair | Changelly Exchange API v2](https://docs.changelly.com/development/generate-keys)

### Currencies

- [Currencies | Changelly Exchange API v2](https://docs.changelly.com/currencies)
- [Get currency list | Changelly Exchange API v2](https://docs.changelly.com/currencies/get-currencies)
- [Get currency information | Changelly Exchange API v2](https://docs.changelly.com/currencies/get-currencies-full)
- [Get available pairs | Changelly Exchange API v2](https://docs.changelly.com/currencies/get-pairs)

### Limits

- [Limits | Changelly Exchange API v2](https://docs.changelly.com/limits)
- [Get limits | Changelly Exchange API v2](https://docs.changelly.com/limits/get-pairs-params)
- [Get minimum amount | Changelly Exchange API v2](https://docs.changelly.com/limits/get-min-amount)

### Floating rate transactions

- [Floating rate transactions | Changelly Exchange API v2](https://docs.changelly.com/category/floating-rate-transactions)
- [Estimate exchange | Changelly Exchange API v2](https://docs.changelly.com/float/get-exchange-amount)
- [Create transaction | Changelly Exchange API v2](https://docs.changelly.com/float/create-transaction)

### Fixed rate transactions

- [Fixed rate transactions | Changelly Exchange API v2](https://docs.changelly.com/category/fixed-rate-transactions)
- [Estimate fixed rate exchange | Changelly Exchange API v2](https://docs.changelly.com/fix/get-fix-rate-for-amount)
- [Get fixed rate (deprecated) | Changelly Exchange API v2](https://docs.changelly.com/fix/get-fix-rate)
- [Create fixed rate transaction | Changelly Exchange API v2](https://docs.changelly.com/fix/create-fix-transaction)

### Transaction info

- [Get status | Changelly Exchange API v2](https://docs.changelly.com/info/get-status)
- [Get transactions | Changelly Exchange API v2](https://docs.changelly.com/info/get-transactions)

### Address validation

- [Validate address | Changelly Exchange API v2](https://docs.changelly.com/validate-address)

### Migration + DeFi

- [Migration from Exchange API v1 | Changelly Exchange API v2](https://docs.changelly.com/migration-guide)
- [DeFi Swap API | Changelly Exchange API v2](https://docs.changelly.com/category/defi-swap-api)
