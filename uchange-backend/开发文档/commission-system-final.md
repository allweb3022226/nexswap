# 佣金与业绩体系设计（确认版）

> 版本：v1.3  
> 适用项目：nexswap / UChange  
> 状态：已确认（§16 游客/匿名；§18 用户中心 API / 邀请绑定 / 订单双轨已实施）

---

## 1. 方案概述

每一笔 `finished` 订单，平台利润为 `P` 时，系统**同时**完成三件事：

| 序号 | 类型 | 说明 |
|------|------|------|
| ① | **业绩统计** | 个人/团队业绩（无限代），用于升级与展示 |
| ② | **二级分销** | 推荐链倒推 2 层，固定比例发佣 |
| ③ | **级差收益** | 沿上级链，按用户等级 L1/L2/L3 做差额分佣 |

**核心原则：**

- 三套逻辑**分开计算、分开配置、分开落库**，由同一 Worker 触发
- **业绩**与**发佣**分离：业绩无限代累加；佣金分「二级」与「级差」两套计算器
- 总佣金建议配置封顶：`总佣金 ≤ P × maxTotalRate`

---

## 2. 名词定义（避免混淆）

推荐链（从买家往上数）：

```
买家(U) ← 链上L1(直推) ← 链上L2(间推) ← L3 ← L4 ← …
```

| 名称 | 含义 | 用途 |
|------|------|------|
| **链上 L1** | `buyer.parentId` | **二级分销**直推上级 |
| **链上 L2** | `parent(L1)` | **二级分销**间推上级 |
| **等级 L1/L2/L3** | 用户身份（由业绩升级） | **级差**比例 1%/2%/3% |
| **伞下** | 全体下级（无限代） | 业绩统计、级差收益来源 |

同一人可以既是某单的「链上 L1」，又是「等级 L2」——会同时拿二级与级差，两套独立计算。

---

## 3. 二级分销

### 3.1 规则

- 每笔 `finished` 订单，平台利润 `P`
- **只倒推 2 层**发佣，与用户等级无关
- 配置项：`l1Rate`、`l2Rate`（当前运行值见 `services/settlement/config.js`，默认 L1=30%、L2=20%）

```
链上L1 = buyer.parentId
链上L2 = parent(L1)

若 L1 存在: 佣金 = P × l1Rate
若 L2 存在: 佣金 = P × l2Rate
```

### 3.2 实现

- 独立模块：`TwoTierCalculator`
- 账本类型：`commissionModule: 'two_tier'`，`commissionType: 'two_tier_l1' | 'two_tier_l2'`
- 订单标记：`twoTierSettled`

---

## 4. 级差收益

### 4.1 用户等级（由业绩自动升级）

等级由**伞下团队业绩**达到门槛后自动升级（建议每日定时任务扫描）：

| 用户等级 | 升级条件（团队业绩） | 级差比例 `levelRate` |
|----------|----------------------|----------------------|
| 普通（无等级） | 未达 L1 门槛 | 0% |
| **L1** | 达到 **10 万** | **1%** |
| **L2** | 达到 **20 万** | **2%** |
| **L3** | 达到 **50 万** | **3%** |

**待产品定稿项（实现前写死）：**

- 业绩口径：建议 `teamVolumeTotal`（伞下累计，不含本人）
- 金额单位：与 `platformRevenue` 一致（如 USD）
- 取满足条件的**最高档**（50 万为 L3，不重复占 L1/L2/L3）

### 4.2 单笔订单级差算法

收益来自伞下：下级订单完成时，上级链参与分佣。

```
P = order.platformRevenue
occupied = 0
current = buyer.parentId

while current 存在:
  R = current.levelRate   // 结算时快照：0 / 1% / 2% / 3%
  if R > occupied:
    佣金 = P × (R - occupied)
    写 ledger(differential)
    occupied = R
  current = current.parentId
  if occupied >= 3%: break   // 可选提前结束
```

### 4.3 实现

- 独立模块：`DifferentialCalculator`
- 账本类型：`commissionModule: 'differential'`
- 订单标记：`differentialSettled`
- 结算时写入 `levelSnapshots`（上级等级快照，防事后改级影响历史）

---

## 5. 业绩统计（无限代）

### 5.1 口径

| 字段 | 定义 |
|------|------|
| `personalVolume*` | 本人 `finished` 订单的平台利润 |
| `teamVolume*` | **全体下级**（无限代）利润累计，**不含本人** |

### 5.2 实时更新（目标 3 秒内）

订单 `finished` 且幂等通过后：

```
1. buyer.personalVolume* += P
2. current = buyer.parentId
   while current:
     current.teamVolume* += P
     current = current.parentId
3. order.performanceApplied = true
```

- 实现：**异步 Worker + 向上冒泡**，读汇总字段 O(1)
- 独立模块：`PerformanceService`
- 幂等表：`performance_events`（`orderId` unique）

### 5.3 与佣金的关系

- 业绩用于：等级升级（10万/20万/50万）、团队页展示
- **不在单笔订单内改等级**；由 `LevelUpgradeJob` 定时处理
- 级差结算使用**当时等级快照**

---

## 6. 单笔订单完整流程

### 6.1 触发条件

```
订单 status === 'finished'
且 platformRevenue = P 已计算
且 有 user_id（identity_type 为 user 或 guest）
且 未完整结算（幂等）
  → OrderSettlementWorker.handle(orderId)

identity_type === 'anonymous' 或 settlementStatus === 'skipped'
  → 不进入结算
```

### 6.2 执行顺序

```
1. ① PerformanceService
     - performance_events 幂等插入
     - buyer.personal += P
     - 无限代 ancestors.team += P
     - performanceApplied = true

2. ② TwoTierCalculator
     - L1: P × l1Rate
     - L2: P × l2Rate
     - twoTierSettled = true

3. ③ DifferentialCalculator
     - 沿 parent 链级差（0%/1%/2%/3%）
     - differentialSettled = true

4. TotalCapValidator
     - sum(ledger) ≤ P × maxTotalRate

5. 更新用户余额（或 T+N 先进 frozenBalance）
```

### 6.3 流程图

```mermaid
flowchart TD
    A[finished 订单 P] --> B[① 业绩冒泡 无限代]
    B --> C[② 二级 L1/L2 固定]
    C --> D[③ 级差 按等级差额]
    D --> E[总佣金封顶校验]
    E --> F[写 ledger + 更新余额]
```

---

## 7. 完整数字示例

假设：`P = 100`，`l1Rate = 30%`，`l2Rate = 10%`

推荐链：

```
买家 U
  ↑ 甲（链上L1，无等级）
  ↑ 乙（链上L2，等级L1=1%）
  ↑ 丙（等级L3=3%）
  ↑ …更上级（参与业绩，级差视等级而定）
```

### ① 业绩（+100）

| 用户 | personal | team |
|------|----------|------|
| U | +100 | — |
| 甲、乙、丙及更上级 | — | 各 +100 |

### ② 二级

| 受益人 | 类型 | 金额 |
|--------|------|------|
| 甲 | two_tier_l1 | 30 |
| 乙 | two_tier_l2 | 10 |

### ③ 级差

| 上级 | 等级 | 本段 | 金额 |
|------|------|------|------|
| 甲 | 0% | 0 | 0 |
| 乙 | 1% | 1% | 1 |
| 丙 | 3% | 2% | 2 |

### 本笔汇总

| 项目 | 金额 |
|------|------|
| 业绩计入 | 100（统计，非现金） |
| 二级佣金 | 40 |
| 级差佣金 | 3 |
| **现金佣金合计** | **43** |

---

## 8. 数据表设计

### 8.1 `users`（扩展）

```js
// 身份
email, emailVerified, username, password, status, role
accountType: 'guest' | 'registered'   // guest=游客自动建档；registered=可登录
guestId: String                      // 浏览器 UUID，与游客账号一一对应，unique sparse

// 无限代关系
parentId, path, depth, rootId, inviteCode

// 团队人数（可选）
directCount, teamCount

// 业绩汇总
personalVolumeTotal, teamVolumeTotal
personalVolume30d, teamVolume30d
personalVolumeMonth, teamVolumeMonth
personalVolumeToday, teamVolumeToday
volumeStatDate

// 级差等级
level: 'none' | 'L1' | 'L2' | 'L3'
levelRate: '0' | '0.01' | '0.02' | '0.03'
levelUpdatedAt

// 佣金余额
commissionTotal, availableBalance, frozenBalance, withdrawAddress
```

**索引：** `email` unique（partial）、`inviteCode` unique、`guestId` unique sparse、`parentId`、`path`

### 8.2 `creatorder`（订单扩展）

```js
user_id          // 可选：买家 users._id；匿名单为 null
guest_id         // 可选：浏览器游客 UUID（有档案的游客）
identity_type: 'user' | 'guest' | 'anonymous'

turnoverUsdt, platformRevenue, revenueCurrency
settlementStatus: 'pending' | 'processing' | 'completed' | 'failed' | 'skipped'
performanceApplied, twoTierSettled, differentialSettled
levelSnapshots, settlementError, settlementCompletedAt
```

| `identity_type` | 含义 | `user_id` | 结算 |
|-----------------|------|-----------|------|
| `user` | 已登录 JWT 下单 | 有 | 正常分佣 |
| `guest` | 游客（带 ref 建档或复用已有 `guest_id`） | 有 | 正常分佣 |
| `anonymous` | 纯匿名（无 ref、无已建档 `guest_id`） | **无** | 创建时 `settlementStatus=skipped`，不参与业绩/佣金 |

> **v1.2**：不再要求每笔订单必有 `user_id`。仅 `user` / `guest` 走 `OrderSettlementWorker`；`anonymous` 订单仍入库（Changelly 快照 + 状态同步），用于运营排查，但不建 `users`、不结算。

### 8.3 `performance_events`（业绩幂等）

```js
orderId,        // unique
buyerId, amount, currency, appliedAt, ancestorCount
```

### 8.4 `performance_daily`（日汇总，对账）

```js
userId, date,   // unique compound
personalVolume, teamVolume, orderCount
```

### 8.5 `commission_config`（设计稿）与运行配置

**设计稿（库表 `commission_config`，待接入后台）：**

```js
{
  activeMode: 'hybrid',

  twoTier: {
    enabled: true,
    baseOn: 'platformRevenue',
    l1Rate: '0.30',
    l2Rate: '0.10'
  },

  differential: {
    enabled: true,
    baseOn: 'platformRevenue',
    maxRate: '0.03'
  },

  hybrid: {
    maxTotalRate: '0.50'
  },

  settlementDelayHours: 0,
  minWithdraw: '10'
}
```

**当前运行配置（代码写死，改后需重启后端）：** `services/settlement/config.js`

| 键 | 默认值 | 说明 |
|----|--------|------|
| `REVENUE_RATE` | `0.003` | 平台利润率 P = 成交额 V × 0.3% |
| `twoTier.l1Rate` | `0.3` | 链上 L1 得 P × 30% |
| `twoTier.l2Rate` | `0.2` | 链上 L2 得 P × 20%（可设为 `0` 关闭间推二级） |
| `differential.poolRate` | `0.5` | 级差总预算 = P × 50% |
| `differential.maxLevelRate` | `0.03` | 级差累计占用上限 3% |
| `levelRules` | L1/L2/L3 | 团队业绩门槛 10万/20万/50万 USDT |

默认上级邀请码（仅**注册用户无 ref**）：`services/user/config.js` → `DEFAULT_PARENT_INVITE_CODE`（环境变量，默认 `UCHANGE`）。

分享链接域名：`APP_WEB_URL`（`services/user/inviteCode.js`，默认 `https://www.uchange.cc`）。

### 8.6 `level_rules`（等级升级）

```js
{ level: 'L1', rate: '0.01', minTeamVolume: '100000', sort: 10 }
{ level: 'L2', rate: '0.02', minTeamVolume: '200000', sort: 20 }
{ level: 'L3', rate: '0.03', minTeamVolume: '500000', sort: 30 }
```

### 8.7 `commission_ledger`（佣金账本）

```js
orderId, buyerId, beneficiaryId,

commissionModule: 'two_tier' | 'differential',
commissionType: 'two_tier_l1' | 'two_tier_l2' | 'differential',

baseAmount, rate, commissionAmount,
tier: 1 | 2 | null,              // 二级用
occupiedRateBefore: String,      // 级差用

beneficiaryLevel, levelRateSnapshot,

status: 'pending' | 'confirmed' | 'reversed',
availableAt, confirmedAt, createdAt
```

**唯一索引：** `{ orderId, beneficiaryId, commissionType, tier }`

### 8.8 `commission_withdrawals`

```js
userId, amount, address, currency,
status: 'pending' | 'approved' | 'paid' | 'rejected',
txHash, rejectReason, createdAt, updatedAt
```

---

## 9. 幂等与防重

| 步骤 | 幂等键 |
|------|--------|
| 业绩 | `performance_events.orderId` unique |
| 二级 | `ledger(orderId, beneficiaryId, two_tier_l1/l2)` unique |
| 级差 | `ledger(orderId, beneficiaryId, differential)` unique |

`GetStatus` 多次返回 `finished` 时，重复插入失败则跳过，不重复加业绩、不重复发佣。

任一步失败可单独重试（依赖各步独立 settled 标记）。

---

## 10. 代码结构建议

```
services/settlement/
  OrderSettlementWorker.js      // 总入口
  PerformanceService.js         // ① 业绩
  TwoTierCalculator.js          // ② 二级
  DifferentialCalculator.js     // ③ 级差
  TotalCapValidator.js          // 总佣金封顶
  LevelUpgradeJob.js            // 定时升级（非单笔订单内）
```

---

## 11. API 规划（v1.3 实施状态）

### 11.1 认证与邀请

| 接口 | 状态 | 说明 |
|------|------|------|
| `POST /api/invite/bind` | **已实施** | **推荐**：接受邀请码 `ref`，建档并绑定 `parentId`（与注册分离） |
| `POST /api/auth/guest-init` | 兼容保留 | 逻辑同 `invite/bind`；无 `ref` 时不建档 |
| `POST /api/auth/register` | 已实施 | 注册：游客转正（`guest_id`）或新用户（`ref` / 默认上级） |
| `POST /api/auth/login` | 已实施 | 登录 JWT；`accountType=guest` 不可登录 |

实现：`routes/api/user/Invite.js`、`routes/api/user/Auth.js`、`services/user/inviteBind.js`。

### 11.2 用户中心（Profile）

| 接口 | 状态 | 说明 |
|------|------|------|
| `GET /api/user/me` | 已实施 | 个人信息、佣金余额、等级、`shareLink` |
| `GET /api/user/invite` | 已实施 | 邀请码、分享链接、直推/团队人数 |
| `GET /api/user/direct-referrals` | 已实施 | 直推下级列表（分页） |
| `GET /api/user/fund-records` | 已实施 | **仅佣金入账**（分销 / 极差），不含提现 |
| `GET /api/user/withdraw-records` | 已实施 | **提现明细**；可选 `?status=pending\|approved\|paid\|rejected` |
| `GET /api/user/orders` | 已实施 | 我的兑换订单（`user_id`）；可选 `?id=`、`?status=` |
| `GET /api/user/performance` | 已实施 | 业绩与等级 |
| `GET /api/user/commissions` | 保留 | 旧佣金列表（`Commission.js`），新前端优先 `fund-records` |
| `POST /api/user/withdraw` | 待实现 | 提现申请 |

实现：`routes/api/user/Profile.js`；提现表 `models/CommissionWithdrawalModel.js`。

### 11.3 下单与状态

| 接口 | 说明 |
|------|------|
| `POST /api/transaction/create_*` | 创建订单；JWT 或 `guest_id` / `ref` |
| `POST /api/transactions/status/sync` | 轮询 Changelly 状态并更新库（登录/未登录共用） |

下单须带 `Authorization`（已登录）或 body 中 `guest_id` / `ref`（未登录）；详见 §16.9、§18.4。

**nginx**：凡 `/api/*` 统一反代即可，无需为各子路径单独配置；分享链 `/?ref=` 走 SPA `try_files`。

---

## 12. 实施顺序

| 阶段 | 内容 |
|------|------|
| 1 | 扩展 `users`（关系 + 业绩字段）+ 注册归因 `inviteCode` |
| 2 | 扩展 `creatorder` + `performance_events` + `PerformanceService` |
| 3 | `commission_config` + `level_rules` + `commission_ledger` |
| 4 | `TwoTierCalculator` + `DifferentialCalculator` + `OrderSettlementWorker` |
| 5 | `performance_daily` 日终对账 + `LevelUpgradeJob` |
| 6 | 提现 + 前端个人中心/团队页 |
| 6+ | **v1.3**：邀请绑定独立 API、资金/提现/订单接口拆分、前端订单双轨（见 §18） |

---

## 13. 与现有代码衔接

- **邀请绑定（推荐）**：`POST /api/invite/bind` → `services/user/inviteBind.js` → `ensureGuestUser`
- **游客建档（兼容）**：`POST /api/auth/guest-init` → 同上 `guestInit()`，行为与 v1.2 一致
- **下单身份**：`resolveOrderIdentity`（`services/swap/resolveOrderIdentity.js`）— JWT 优先；未登录时有 `ref` 建档、有档案复用、否则 **匿名单**
- **注册/推荐关系**：`services/user/register.js`；**仅注册用户**无 `ref` 时绑 `DEFAULT_PARENT_INVITE_CODE`（`services/user/config.js`）
- **游客无 ref**：`resolveGuestParentByRef`，**不绑**默认上级（`parentId = null`）
- **状态同步**：`GetStatus` 发现 `finished` → `OrderSettlementWorker`（不阻塞 HTTP；`anonymous` 订单跳过）
- **扫库兜底**：`SettlementReconcileJob`（`bin/www` 启动），仅扫 `finished` + 有 `user_id` 的待结算单
- **前端邀请**（`uchange-frontend/src/utils/guest.js`、`router/index.js`）：
  - 分享链 `/?ref=邀请码` → `bindInvite()` → `POST /api/invite/bind` → `replace` 到 `/swap`（**无落地页**）
  - `ref` 写入 `localStorage`（`nexswap_pending_ref`）；`guest_id` → `nexswap_guest_id`
  - 登录/注册成功 `setAuthSession` 与 `logout` 时 **清空** `nexswap_orders` 本地订单缓存
- **前端订单双轨**（详见 §18）：
  - 已登录：列表 `GET /api/user/orders`；下单仍 `saveOrder`；详情先本地后 API 兜底；轮询仍 `status/sync`
  - 未登录：列表/详情 `localStorage`

---

## 14. 边界规则

| 场景 | 处理 |
|------|------|
| 无 L1 | 不发二级；级差无从买家上级算起 |
| 有 L1 无 L2 | 只发 L1 二级；级差仍从 L1 向上 |
| 上级无等级 | 级差本段 0%，不抬高 occupied |
| 重复 finished 回调 | 各步幂等跳过 |
| 总佣金超限 | 按配置缩减或阻断并告警 |
| 注册后改上级 | 历史订单用订单快照，不追溯 |
| 游客已建档后再点他人链接 | **不改** `parentId`（首次触达归因） |
| 游客未转正直接交易 | 有 `user_id` 时正常分佣；`accountType` 仍为 `guest` |
| 游客账号登录 | 拒绝；须 `register` 携带 `guest_id` 转正 |
| **无 ref 打开站点** | **不调用** `invite/bind`，**不建** `users` |
| **无 ref 下单（无档案）** | **匿名单**：订单入库，`user_id=null`，`settlementStatus=skipped` |
| **无 ref 下单（本地有 `guest_id` 且库中已有档案）** | 复用原游客，**不重复建档** |
| **注册用户无 ref** | `parentId` 绑 `DEFAULT_PARENT_INVITE_CODE` |
| **游客建档有 ref** | `parentId` = 邀请人；**游客建档无 ref**（不应出现，`invite/bind` 要求 `ref` 必填） |
| 清 localStorage 后再无 ref 下单 | 新匿名单，与旧游客档案无法关联 |

---

## 15. 合规与风控

- 总佣金封顶，避免平台亏损
- 仅 `finished` 订单结算；建议 T+N 冻结再进 `availableBalance`
- 防自推、防循环推荐、注册关系不可随意改
- 分销与团队计酬在部分地区可能受监管，需法务评估

---

## 16. 注册、登录与游客建档（懒注册）

> 实施模块：`routes/api/user/Auth.js`、`routes/api/user/Invite.js`、`services/user/inviteBind.js`、`services/user/register.js`、`services/user/ensureGuestUser.js`、`services/swap/resolveOrderIdentity.js`

### 16.1 设计目标

| 目标 | 说明 |
|------|------|
| 低门槛裂变 | 带邀请链接的用户可换汇、发展下级 |
| 控制无效数据 | **无 ref 进站不建档**，避免纯浏览产生大量 `users` |
| 匿名可兑换 | **无 ref 仍可下单**，订单进库但不建 `users` |
| 邀请归因 | **有 ref** 时首次建档绑定 `parentId`，之后不改 |
| 正常分佣 | 有 `user_id` 的订单（登录用户 / 游客）走同一套结算 |
| 懒注册 | 可先交易、后设用户名密码转正 |

### 16.2 账号类型

| `accountType` | 含义 | 何时产生 | 能否登录 | 能否分佣 |
|---------------|------|----------|----------|----------|
| `guest` | 游客 | **带 ref** 的 `invite/bind` 或带 ref 下单时建档 | 否 | 是（订单有 `user_id`） |
| `registered` | 已转正 / 直接注册 | `register` | 是 | 是 |

**匿名单（无 `users` 记录）：**

| 标识 | 含义 | 何时产生 | 结算 |
|------|------|----------|------|
| `identity_type=anonymous` | 纯匿名买家 | 无 ref、无已建档 `guest_id` 时下单 | **跳过**（`settlementStatus=skipped`） |

- 游客账号：`guestId`（浏览器 UUID）↔ `users._id` **一一对应**（仅建档后）
- 游客占位用户名：`g_<guestId 去横线前 20 位>`，转正时改为真实 `username`
- 游客密码：随机生成，不可用于登录

### 16.3 推荐关系（上级绑定）

不信任客户端传 `parentId`，仅通过邀请码 `ref`（上级的 `inviteCode`）解析：

| 路径 | 无 `ref` | 有 `ref` |
|------|----------|----------|
| **游客建档**（`ensureGuestUser`） | `parentId = null`（且仅在有 ref 时才会建档） | `parentId` = 邀请人 |
| **注册用户**（`registerUser`，无 `guest_id`） | `parentId` = 默认邀请人 `DEFAULT_PARENT_INVITE_CODE` | `parentId` = 邀请人 |

配置：

- 环境变量：`DEFAULT_PARENT_INVITE_CODE`（默认 `UCHANGE`）
- 代码：`services/user/config.js`、`resolveParentByRef`（注册）、`resolveGuestParentByRef`（游客）
- **上线前**默认邀请码须在 `users` 表存在且 `status=active`

### 16.4 首次触达归因（只绑一次）

```
用户打开 ?ref=邀请码（例：https://www.uchange.cc/?ref=ENBGLY）
  → 前端 savePendingRef(ref)
  → POST /api/invite/bind（推荐；或兼容 guest-init）
  → ensureGuestUser → parentId = 邀请人
  → 跳转 /swap（无落地页）

用户打开无 ref 链接
  → 不调用 invite/bind
  → 可直接浏览、兑换

用户无 ref 下单
  → 若本地 guest_id 在库中已有档案 → 复用该游客
  → 否则 → 匿名单（订单入库，user_id=null）
```

**邀请绑定与注册分离：**

| 步骤 | 接口 | 作用 |
|------|------|------|
| 接受邀请 | `POST /api/invite/bind` | 建档、`parentId`、返回 `guest_id`；**不设密码** |
| 转正/注册 | `POST /api/auth/register` | 设 `username` / `password`；有 `guest_id` 时**不改** `parentId` |
| 登录 | `POST /api/auth/login` | 签发 JWT |

**规则：**

- `ref` **仅在首次建档**时写入 `parentId`；已有档案的 `guest_id` **不修改**上级（防刷抢下级）
- `localStorage` 中的 `nexswap_pending_ref` 在首次带 ref 访问后可能长期保留，后续下单请求仍可能携带 ref，但对已建档用户幂等、不改 `parentId`
- 换设备 / 新 `guest_id` = 新身份；清缓存后无 ref 再下单 = 新匿名单
- 建档时同步：`path` / `depth` / `rootId`、`inviteCode`、上级 `directCount` / `teamCount` +1（有上级时）

### 16.5 邀请绑定 `POST /api/invite/bind`（v1.3 推荐）

**请求：**

```json
{ "ref": "ENBGLY", "guest_id": "可选，浏览器 UUID" }
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `ref` | **是** | 邀请人的 `inviteCode` |
| `guest_id` | 否 | 本地已有则带上；无则服务端生成 |

**行为：**

| 条件 | 结果 |
|------|------|
| `ref` 无效 | 400「邀请码无效」 |
| `guest_id` 在库中已存在 | 幂等返回（**不改** `parentId`） |
| 有 `ref` 且库中无档案 | 建档，`parentId` = 邀请人，`directCount` +1 |

**响应（成功）：**

```json
{
  "bound": true,
  "profileReady": true,
  "guest_id": "...",
  "userId": "...",
  "inviterInviteCode": "ENBGLY",
  "inviteCode": "下级自己的码",
  "shareLink": "https://www.uchange.cc/?ref=...",
  "accountType": "guest",
  "parentId": "..."
}
```

**前端流程（`router/index.js` + `guest.js`）：**

1. 解析 URL `?ref=` → `savePendingRef`
2. `bindInvite()` → `POST /api/invite/bind`
3. `router.replace('/swap')`（地址栏去掉 `ref`）
4. 邀请码无效：Toast 可选，**不阻断**进入 swap

**分享链接生成：** `buildShareLink(inviteCode)` → `{APP_WEB_URL}/?ref={code}`

---

### 16.6 兼容接口 `POST /api/auth/guest-init`

与 v1.2 相同；**无 `ref` 且库中无档案**时不写库（`profileReady: false`）。新前端请优先 `invite/bind`。

**请求：**

```json
{ "guest_id": "可选", "ref": "可选，邀请码" }
```

**响应（已建档 / `profileReady: true`）：**

```json
{
  "profileReady": true,
  "guest_id": "...",
  "userId": "...",
  "inviteCode": "ABC123",
  "shareLink": "https://www.uchange.cc/?ref=ABC123",
  "accountType": "guest"
}
```

**响应（未建档 / `profileReady: false`）：**

```json
{
  "profileReady": false,
  "guest_id": null
}
```

---

### 16.7 注册 `POST /api/auth/register`

两种路径：

#### A. 游客转正（推荐）

```json
{
  "guest_id": "localStorage 中的 UUID",
  "username": "新用户名",
  "password": "密码",
  "email": "可选"
}
```

- 在**同一** `users` 记录上更新 `username` / `password`
- **`parentId`、`inviteCode` 不变**；历史订单 `user_id` 已正确，无需归并
- `accountType` → `registered`

#### B. 新用户直接注册（无 prior guest_id）

```json
{
  "username": "...",
  "password": "...",
  "email": "可选",
  "ref": "可选，邀请码；无则绑默认上级"
}
```

- 新建 `users`，`accountType=registered`
- 有 `ref` → 绑邀请人；无 `ref` → 绑 `DEFAULT_PARENT_INVITE_CODE`

**校验：**

- `username`、`password` 必填
- `ref` 无效 → 400「邀请码无效」
- 默认邀请码未配置/不存在 → 400「默认邀请码无效」
- `guest_id` 无对应游客 → 404
- 用户名/邮箱冲突 → 409

### 16.8 登录 `POST /api/auth/login`

```json
{ "username": "...", "password": "..." }
```

**规则：**

- `accountType === 'guest'` → **403**，提示先携带 `guest_id` 调用 `register` 转正
- 校验通过后签发 JWT（`Authorization: Bearer <token>`，默认有效期 1 小时）
- JWT payload 含 `_id`、`username`；**下单时 `user_id` 只认 JWT**，不信任 body 中的 `user_id`

**成功响应（节选）：**

```json
{
  "id": "...",
  "username": "...",
  "token": "...",
  "tokenType": "Bearer"
}
```

### 16.9 下单与身份解析

创建订单（`create_fix_order` / `create_float_order`）使用 `optionalAuth` + `resolveOrderIdentity`：

| 场景 | 条件 | 订单字段 | 是否建 `users` | 结算 |
|------|------|----------|----------------|------|
| 已登录 | JWT | `user_id`，`identity_type=user` | 否 | 是 |
| 游客（有 ref） | body 带 `ref` | `user_id` + `guest_id`，`identity_type=guest` | 首次是 | 是 |
| 游客（复用档案） | body 带 `guest_id` 且库中已有 | `user_id` + `guest_id`，`identity_type=guest` | 否 | 是 |
| **匿名** | 无 ref、无已建档 `guest_id` | **无 `user_id`**，`identity_type=anonymous` | **否** | **跳过** |

**前端 `buildGuestOrderFields()`（`uchange-frontend/src/utils/guest.js`）：**

- 有 `nexswap_pending_ref` → 传 `ref` + `guest_id`
- 无 ref 但本地有 `nexswap_guest_id` → 仅传 `guest_id`
- 两者皆无 → **不传身份字段**（后端走匿名单）

**匿名单落库（`saveOrderSnapshot`）：**

- 正常写入 Changelly 订单字段
- `settlementStatus = 'skipped'`，`settlementError = '匿名订单不参与分佣结算'`

### 16.10 分享与下级分佣

```
上级 A（已注册，有 inviteCode）
  → 分享 shareLink：https://www.uchange.cc/?ref=A的邀请码
  → 下级 B 打开链接 → invite/bind 建档
  → B.parentId = A
  → B 完成交易（无需注册）→ A 为链上 L1，拿二级 + 上级链级差
  → B 可选 register 转正后登录
```

### 16.11 流程图

```mermaid
flowchart TD
  subgraph 带ref游客
    A[打开 ?ref=码] --> B[invite/bind 建档]
    B --> C[parentId 锁定]
    C --> D[跳转 /swap]
    D --> E[下单 guest]
    E --> F[finished 正常结算]
    C --> G{转正?}
    G -->|register + guest_id| H[registered 可登录]
    G -->|否| E
  end
  subgraph 无ref匿名
    I[打开无 ref 链接] --> J[不 invite/bind]
    J --> K[下单 无身份字段]
    K --> L[匿名单入库 skipped]
  end
  subgraph 无ref但有档案
    M[本地有 guest_id] --> N[下单带 guest_id]
    N --> O[复用游客 user_id]
    O --> F
  end
  subgraph 直接注册
    P[register] --> Q[ref 或默认上级]
    Q --> R[registered JWT 下单]
    R --> F
  end
```

### 16.12 App / H5 套壳说明

- **H5 与 App WebView** 共用 `nexswap` 构建产物与 `guest.js` 逻辑，规则一致
- 邀请深链须保证 WebView 打开时 URL 带 `?ref=`，或写入 `localStorage`
- 用户清除 App 缓存后 `guest_id` 丢失，再无 ref 下单将变为匿名单
- 发布新版本 App 前需重新 build 前端以包含 v1.3 身份与用户中心逻辑

---

## 17. 一句话总结

> **每一笔有 `user_id` 的 finished 订单：用 P 做无限代业绩冒泡；对链上 L1/L2 发二级固定佣；沿上级链按等级 L1/L2/L3 发级差；三者独立计算、独立落库、同一 Worker 触发，单笔幂等。带 ref 经 `invite/bind` 懒建档后可分佣；无 ref 匿名订单仅入库不参与结算；注册用户无 ref 仍绑默认上级。v1.3 将邀请绑定与注册分离、资金/提现/订单接口拆分，前端订单列表登录走 API、未登录走本地缓存。**

---

## 18. 用户中心 API 与前端订单双轨（v1.3）

> 后端：`routes/api/user/Profile.js`、`routes/api/user/Invite.js`  
> 前端：`uchange-frontend/src/utils/api/user.js`、`CommissionsView.vue`、`OrdersView.vue`、`OrderDetailView.vue`

### 18.1 v1.3 变更摘要

| 类别 | 变更 |
|------|------|
| 邀请 | 新增 `POST /api/invite/bind`，与 `register` 分离；`guest-init` 保留兼容 |
| 资金明细 | 拆为 `fund-records`（佣金入账）与 `withdraw-records`（提现记录） |
| 订单查询 | 新增 `GET /api/user/orders`（`user_id` = 当前用户，DB 分页） |
| 前端订单 | **双轨**：已登录列表走 API；未登录列表走 `localStorage`；下单仍本地 `saveOrder` |
| 会话切换 | 登录成功 / 退出时 `clearOrders()`，避免本地与库内订单混显 |
| UI 修复 | `CommissionsView` Tab 类名改为 `fund-tabs`，避免与全局底栏 `.tab-bar` 冲突 |

### 18.2 资金明细接口

#### `GET /api/user/fund-records` — 佣金入账

- **数据源**：`commission_ledger`，`beneficiaryId = 当前用户`
- **范围**：仅分销（`two_tier`）与极差（`differential`）入账，**不含提现**
- **分页**：`?page=`、`?pageSize=`（默认 20，最大 100）
- **排序**：`confirmedAt` 降序，其次 `createdAt`

**响应 `data.list[]` 字段：**

| 字段 | 说明 |
|------|------|
| `id` | 账本记录 ID |
| `amount` | 佣金金额 |
| `type` | `分销佣金` / `极差佣金` |
| `time` | 确认时间 `YYYY-MM-DD HH:mm:ss` |

#### `GET /api/user/withdraw-records` — 提现明细

- **数据源**：`commission_withdrawals`，`userId = 当前用户`
- **筛选**：可选 `?status=pending|approved|paid|rejected`
- **分页**：同上

**响应 `data.list[]` 字段：**

| 字段 | 说明 |
|------|------|
| `id` | 提现记录 ID |
| `amount` / `currency` | 金额与币种 |
| `address` | 收款地址 |
| `status` / `statusLabel` | 原始状态与中文标签 |
| `txHash` / `rejectReason` | 链上哈希 / 拒绝原因 |
| `time` | 最近更新时间 |

**前端 `CommissionsView.vue`：**

- 双 Tab：「佣金明细」→ `fetchFundRecords`；「提现明细」→ `fetchWithdrawRecords`
- Tab 容器类名 `fund-tabs` / `fund-tab`（勿用 `tab-bar`，与 `App.vue` 底栏冲突）

### 18.3 订单查询接口

#### `GET /api/user/orders`

- **数据源**：`creatorder`，`user_id = JWT._id`
- **筛选**：`?id=`（单笔）、`?status=`（Changelly 状态）
- **分页**：`?page=`、`?pageSize=`
- **排序**：`updatedAt` 降序

**响应 `data.list[]` 字段（节选）：**

| 字段 | 说明 |
|------|------|
| `id` | Changelly 订单 ID |
| `status` / `statusLabel` | 状态与中文 |
| `fromAmount` / `toAmount` | 兑换数量 |
| `fromSym` / `toSym` | 币种符号 |
| `savedAt` | 展示用时间戳（ms） |

> 仅返回已绑定 `user_id` 的订单；匿名单（`user_id=null`）不在此接口出现。

### 18.4 前端订单双轨策略

| 场景 | 列表数据来源 | 详情首屏 | 下单 | 状态轮询 |
|------|--------------|----------|------|----------|
| **已登录** | `GET /api/user/orders` | 先 `localStorage`，无则 `fetchUserOrders({ id })` | 仍 `saveOrder` 写本地 | `POST /transactions/status/sync` + `updateOrderStatus` |
| **未登录** | `localStorage`（`nexswap_orders`） | `localStorage` | `saveOrder` | 同上 |

**设计理由：**

1. 下单流程仍依赖本地快照（地址、进度条、轮询），与是否登录无关
2. 登录后列表以库为准，展示该账号下全部历史订单（含游客期已绑 `user_id` 的单）
3. 登录/退出清空本地订单，防止上一账号或未登录缓存与当前会话混淆

**关键前端文件：**

| 文件 | 职责 |
|------|------|
| `utils/api/user.js` | `fetchFundRecords`、`fetchWithdrawRecords`、`fetchUserOrders` |
| `utils/storage.js` | `getOrders`、`saveOrder`、`updateOrderStatus`（支持 upsert）、`clearOrders` |
| `utils/user.js` | `setAuthSession` / `logout` 时调用 `clearOrders()` |
| `views/OrdersView.vue` | `getToken()` 分支加载列表 |
| `views/OrderDetailView.vue` | 本地优先，API 兜底；轮询写回 `updateOrderStatus` |

### 18.5 邀请绑定前端流程（v1.3）

```
URL 含 ?ref=邀请码
  → router/index.js：savePendingRef(ref)
  → guest.js：bindInvite() → POST /api/invite/bind
  → 成功：持久化 guest_id、inviteCode 等
  → router.replace('/swap')（去掉地址栏 ref，无落地页）
  → 邀请码无效：可选 Toast，不阻断进入 swap
```

分享链接格式：`{APP_WEB_URL}/?ref={inviteCode}`（默认域名 `https://www.uchange.cc`）。

### 18.6 待实现

| 项 | 说明 |
|----|------|
| `POST /api/user/withdraw` | 提现申请提交 |
| 后台 `commission_config` | 运行参数仍读 `services/settlement/config.js` |
