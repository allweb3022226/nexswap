'use strict'; // 启用严格模式

/**
 * 佣金与提现路由（与 Profile 同挂载前缀 /api/user）
 *
 *   GET  /api/user/commissions  — 资金明细（时间 / 金额 / 类型）
 *   POST /api/user/withdraw     — 提现申请（待实现）
 *
 * 数据来源：commission_ledger（逐笔佣金）
 */

const router = require('express').Router(); // 子路由，挂载在 /api/user
const checkToken = require('../../../middlewares/checkTokenMiddle'); // JWT 校验
const CommissionLedgerModel = require('../../../models/CommissionLedgerModel'); // 佣金账本
const {ethers} = require("ethers")
const CommissionWithdrawalModel = require('../../../models/CommissionWithdrawalModel')
const UserModel = require('../../../models/UserModel')
const {withdraw} = require('../../../services/user/withdraw.js');
const { default: mongoose } = require('mongoose');
const {withdrawLimiter} = require('../../../middlewares/rateLimit.js')

/**
 * 统一返回 501「待实现」
 * @param {import('express').Response} res
 * @param {string} name 接口中文名
 */
function notImplemented(res, name) {
  return res.status(501).json({
    code: 501, // HTTP 语义：未实现
    msg: `${name} is not implemented yet`,
    data: null,
  });
}

/**
 * 账本 commissionModule → 前端展示类型
 * two_tier → Referral Reward; differential → Agent Reward
 */
function toRewardType(commissionModule) {
  if (commissionModule === 'two_tier') return 'Referral Reward';
  if (commissionModule === 'differential') return 'Agent Reward';
  return 'Other';
}

// GET /api/user/commissions?page=1&pageSize=20&orderId=&module=
router.get('/commissions', checkToken, async function (req, res) {
  try {
    const userId = req.user._id; // 当前登录用户 = 佣金受益人
    const pageRaw = Number.parseInt(String(req.query.page), 10); // 页码原始值
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1; // 非法则默认第 1 页
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10); // 每页条数原始值
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 20,
      100
    ); // 默认 20，上限 100
    const skip = (page - 1) * pageSize; // MongoDB skip 偏移

    const filter = { beneficiaryId: userId }; // 只查发给本人的佣金

    const orderId =
      req.query.orderId != null ? String(req.query.orderId).trim() : ''; // 可选：按订单筛
    if (orderId) {
      filter.orderId = orderId; // 精确匹配 Changelly 订单 id
    }

    const module = req.query.module != null ? String(req.query.module).trim() : ''; // 可选：two_tier / differential
    if (module === 'two_tier' || module === 'differential') {
      filter.commissionModule = module; // 按佣金模块筛选
    }

    const rows = await CommissionLedgerModel.find(filter)
      .select('commissionModule commissionAmount confirmedAt createdAt') // 明细所需字段
      .sort({ createdAt: -1 }) // 最新在前
      .skip(skip)
      .limit(pageSize)
      .lean();

    // 仅返回资金明细：时间、金额、类型
    const list = rows.map((row) => ({
      time: row.confirmedAt || row.createdAt, // 到账时间
      amount: row.commissionAmount, // 本笔金额
      type: toRewardType(row.commissionModule), // Referral Reward | Agent Reward
    }));

    return res.status(200).json({
      code: 200,
      msg: 'Query successful',
      data: list, // 资金明细列表
    });
  } catch (err) {
    return res.status(500).json({
      code: 500,
      msg: 'Query failed',
      data: null,
    });
  }
});

// POST /api/user/withdraw — body: { amount, address, currency? } 提现
router.post('/withdraw', checkToken,withdrawLimiter, async function (req, res) {
  //1.解构
  const userId = req.user._id
  const { amount, network, address } = req.body || {}
  //2.参数规范化(统一成干净变量)
  //补充知识1 ：null != undefined //false
  // 知识2：String("   ").trim()  //""
  const withdrawNetwork = network != null ? String(network).trim() : ''  //把null 和 undefined 都变成''.
  const withdrawAddress = address != null ? String(address).trim() : ''
  const amountText = amount !=null ? String(amount).trim() : ""
  
  
  //3.必填校验（有没有传）
  if (!withdrawNetwork || !withdrawAddress) {
    return res.status(400).json({ code: 400, msg: 'Network and address are required' })
  }

  // if(!amount)也行
  if (amount == null || String(amount).trim() === '') {
    return res.status(400).json({ code: 400, msg: 'Withdrawal amount is required' })
  }

  //4.类型和范围（值是否合法：数字，枚举，长度限制等）
  const withdrawamount =  Number(amountText)   //把字符串变成数字，再检查是不是数字，是不是小于2
  if (!Number.isFinite(withdrawamount) || withdrawamount < 2) {   
    return res.status(400).json({ code: 400, msg: 'Minimum withdrawal amount is 2' })
  }

  //5. 格式与业务规则
  if (!ethers.isAddress(withdrawAddress)) {
    return res.status(400).json({ code: 400, msg: 'Invalid withdrawal address' })
  }
  //6. 执行
  //余额校验
  const user = await UserModel.findById(userId)
  .select({availableBalance: 1})
  .lean()

  if(!user){
    return res.status(404).json({
      code: 404,
      msg: 'User not found'
    })
  }
  if(Number(user.availableBalance) < withdrawamount){
    return res.status(400).json({
      code: 400,
      msg: 'Insufficient balance'
    })
  }

  //7. --------拦截重复订单-----------------，
  const inFlight = await CommissionWithdrawalModel.findOne({
    userId,
    status: 'pending',
  }).lean()
  if(inFlight){
    return res.status(429).json({ code: 429, msg: 'A withdrawal is already in progress, please try again later' })
  }
  

  //8. 更新数据库可用余额 和 写提现明细表（mongodb事务）

  const session =  await mongoose.startSession()  
  let withdrawalId =  null
  try {
    await session.withTransaction(async() => {
      //原子扣余额
      const deduct = await UserModel.updateOne( 
        {_id: userId, availableBalance:{$gte: withdrawamount}},
        {$inc:{availableBalance: -withdrawamount}},
        {session}
      )

      if(deduct.modifiedCount !== 1){
        const err = new Error('INSUFFICIENT_BALANCE')
        err.code = 'INSUFFICIENT_BALANCE'
        throw err
      }

      //写提现记录表
      const[record] = await CommissionWithdrawalModel.create(
        [{
          userId,
          amount: withdrawamount,
          address: withdrawAddress,
          currency: 'USDTBSC',
          status:'pending',
        }],
        {session}
      )

      withdrawalId =  record._id  
    })
    
  } catch (error) {
    if(error.code === 'INSUFFICIENT_BALANCE'){ 
      return res.status(400).json({ code: 400, msg: 'Insufficient balance' })
    }
    if(error.code === 11000){
      return res.status(429).json({ code: 429, msg: 'A withdrawal is already being processed, please try again later' })
    }

    return res.status(500).json({ code: 500, msg: 'Withdrawal request failed' })
  }finally{
    await session.endSession()
  }


  //9. 事务已经提交，执行转账操作,
    //主要各种情况要分开处理。1.转账失败，补偿成功，补偿失败。2.转账成功，不需补偿
  let transferdata
  try {
    transferdata = await withdraw(withdrawamount-1, withdrawAddress)
    
  } catch (error) {
    //转账失败：（数据回滚+ 标记拒绝，同一事务）
    const rollbackSession = await mongoose.startSession()
    try {
      await rollbackSession.withTransaction(async() =>{
        //标记拒绝
        const result = await CommissionWithdrawalModel.updateOne(
          {_id: withdrawalId ,status:'pending'},
          {$set: {status: "rejected", rejectReason: 'On-chain transfer failed'}},
          {session: rollbackSession}
        )
        if(result.modifiedCount !== 1){
          throw new Error('REJECT_UPDATE_FAILED')
        }
        //余额回滚
        const userUpdate = await UserModel.updateOne(
          {_id: userId},
          {$inc:{availableBalance: withdrawamount}},
          {session:rollbackSession}
        )

        if (userUpdate.modifiedCount !==1) {
          throw new Error('REJECT_UPDATE_FAILED')
        }
        
        
      })
    } catch (rollbackError) {
      //补偿失败：
      return res.status(500).json({
        code: 500,
        msg: 'Transfer failed and rollback failed'     
        //data: error
      })
    }finally{
      await rollbackSession.endSession()
    }
    return res.status(402).json({
      code: 400,
      msg: 'Transfer failed, balance has been refunded'
    })
  }

  const paid = await CommissionWithdrawalModel.updateOne(
    {_id: withdrawalId, status: 'pending'},
    {$set: {status:'paid', txHash: transferdata.txHash}}
  )
  if(paid.modifiedCount !==1){
  return res.status(500).json({
    code: 500,
    msg: 'Withdrawal succeeded but database update failed',
    data: transferdata
  })}

  return res.status(200).json({
    code: 200,
    msg: 'Withdrawal successful',
    data:transferdata
  })
});



module.exports = router; // 导出供 routes/api/user/index.js 挂载

/*判断为空的方法：字母和数字都要这么先操作
null ? String(network).trim() : ''
具体原理是把 undefined（不传字段） null "" "  " 都变成"",再处理
String(amount ?? '').trim() 等价
null == undefined   // true

try catch 如果包的东西多，可能会导致，多种情况，导致报错。

//主要各种情况要分开处理。1.转账失败，补偿成功，补偿失败。2.转账成功，无需补偿

┌─ 参数四层校验
├─ 用户存在 / inFlight 预检
├─ 【事务】$gte+$inc 扣款 + create pending
├─ 【事务外】链上 withdraw
│     ├─ 失败 → 【补偿事务】rejected + 加余额 → return
│     └─ 成功 ↓
├─ updateOne pending → paid + txHash
└─ return 200

代码风格：步骤化、中文注释、早返回的 Express 路由；
参数先规范化再分层校验；MongoDB 用事务 + $gte/$inc + modifiedCount；
链上放事务外，失败用补偿事务；防重复靠限流 + 预检 + 唯一索引。

*/
