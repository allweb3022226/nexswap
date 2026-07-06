'use strict';

/**
 * 订单管理
 *
 * GET  /api/admin/orders
 *   query: page, pageSize, id, status, username, userId
 *
 * GET  /api/admin/orders/:id
 *   订单详情 + 本单佣金列表
 *
 * POST /api/admin/orders/:id/retry-settlement
 *   重试结算（finished + pending/failed）
 */

const mongoose = require('mongoose');
const router = require('express').Router();
const UserModel = require('../../../models/UserModel');
const OrderModel = require('../../../models/OrderModel');

// GET /api/admin/orders — 分页订单列表
router.get('/', async (req, res) => {
  try {
    // 步骤 1：解析分页参数（page 默认 1，pageSize 默认 50，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 50,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 2：组装筛选条件（有传参才加入 filter）
    const filter = {};

    const userId = String(req.query.userId ?? '').trim();
    const username = String(req.query.username ?? '').trim();

    // 优先按 userId 精准查；否则按用户名模糊查 User 再筛 Order
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      filter.user_id = userId;
    } else if (username) {
      const users = await UserModel.find({
        username: { $regex: username, $options: 'i' },
      }).select('_id').lean();
      const userIds = users.map((u) => u._id);
      filter.user_id = userIds.length ? { $in: userIds } : { $in: [] };
    }

    const status = String(req.query.status ?? '').trim();
    if (status) {
      filter.status = status;
    }

    const id = String(req.query.id ?? '').trim();
    if (id) {
      filter.id = id;
    }

    // 步骤 3：并行查总数 + 当前页列表
    const [total, rows] = await Promise.all([
      OrderModel.countDocuments(filter),
      OrderModel.find(filter)
        .select({
          id: 1,
          user_id: 1,
          currencyFrom: 1,
          currencyTo: 1,
          type: 1,
          amountFrom: 1,
          amountTo: 1,
          payoutAddress: 1,
          payoutHashLink: 1,
          turnoverUsdt: 1,
          updatedAt: 1,
        })
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
    ]);

    // 步骤 4：批量反查 username（订单表只有 user_id，没有 username）
    // 4.1 从当前页订单里，收集所有 user_id（去掉 null，转成字符串）
    const userIds = []  //把查询到的userid 放入数组
    for (const row of rows) {   //循环去除rows对象里面的user_id
      if (row.user_id) {
        userIds.push(String(row.user_id))
      }
    }
   
    
    // 4.2 去重（同一用户可能有多笔订单，user_id 会重复）
    const uniqueUserIds = [...new Set(userIds)]

    // 4.3 一次性查 User 表，拿到 id → username
    let users = []
    if (uniqueUserIds.length > 0) {
      users = await UserModel.find({ _id: { $in: uniqueUserIds } })  //users也是一数组,里面是对象
        .select('username')
        .lean()
    }
    //console.log(users);
    

    // 4.4 做成字典：user_id 字符串 → 用户名，后面组装 list 时直接取
    const userMap = {}   //对象
    for (const u of users) {  //遍历数组
      userMap[String(u._id)] = u.username || ''  //给对象写键值
    }
    //console.log(userMap);
    

    // 步骤 5：组装列表字段（与前端 List.vue 对齐）
    const list = rows.map((row) => ({
      id: row.id || '',
      userId: row.user_id ? String(row.user_id) : '',
      username: row.user_id ? (userMap[String(row.user_id)] || '') : '', //对象取值用[],因为里面是个变量
      currencyFrom: row.currencyFrom || '',
      currencyTo: row.currencyTo || '',
      type: row.type || '',
      amountFrom: row.amountFrom || '',
      amountTo: row.amountTo || '',
      payoutAddress: row.payoutAddress || '',
      payoutHashLink: row.payoutHashLink || '',
      turnoverUsdt: row.turnoverUsdt ?? null,
      updatedAt: row.updatedAt || null,
    }));
    //console.log(list);
    
    // 步骤 6：返回分页结果
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: {
        total,
        page,
        pageSize,
        list,
      },
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '查询失败',
      data: null,
    });
  }
});

module.exports = router;

/*
几个关键知识点:
字典和对象是同一个东西
1.取值方法对比
obj.name 属性名固定
obj[key]属性名不固定,key是个变量或者表达式

*/