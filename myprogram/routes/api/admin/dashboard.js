'use strict';

/**
 * 仪表盘
 *
 * GET /api/admin/dashboard/stats
 *   注册用户 / 游客 / 今日订单 / 成交额 / 结算失败 / 待处理提现 / 提现钱包余额
 */

const router = require('express').Router();
const UserModel = require('../../../models/UserModel')
const OrderModel = require('../../../models/OrderModel')
//const CommissionLedgerModel = require('../../../models/CommissionLedgerModel')
//const performance_events = require('../../../models/PerformanceEventModel')

router.get('/stats', async (req, res) => {
    try {

        //1. 北京时间「今日」起止 → 内部为 UTC Date，可直接用于 updatedAt 等字段查询
        const bjDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' })
        const startTime = new Date(`${bjDate}T00:00:00.000+08:00`)
        const endTime = new Date(`${bjDate}T23:59:59.999+08:00`)
        //2.并行查库
        const [
            registerUserCount,
            guestUserCount,
            teamVolumeTotal,
            totalOrderAmt,
            registerUserCountToday,

            guestUserCountToday,
            teamVolumeTotalToday,
            VolumeToday
        ] = await Promise.all([
            //总数
            UserModel.countDocuments({ accountType: 'registered' }),  //注册总量
            UserModel.countDocuments({ accountType: 'guest' }),  //游客总量
            UserModel.findOne({ username: 'lidamao01' }),  //交易总量
            OrderModel.countDocuments({ status: 'finished' }), //总订单数
            //今日注册用户和游客用户
            UserModel.countDocuments({ accountType: 'registered', createdAt: { $gte: startTime, $lte: endTime } }),
            UserModel.countDocuments({ accountType: 'guest', createdAt: { $gte: startTime, $lte: endTime } }),
            OrderModel.aggregate([
                {
                    $match: {  //帅选
                        status: 'finished',
                        turnoverUsdt: { $gt: 0 },
                        updatedAt: { $gte: startTime, $lte: endTime },
                    },
                },
                {
                    $group: {  //分组求和最后得到一个数组
                        _id: null,
                        total: { $sum: '$turnoverUsdt' },
                    },
                },
            ]),
            OrderModel.countDocuments({ updatedAt: { $gte: startTime, $lte: endTime } }) //今日订单

        ])


        //3.组装接口数据
        const data = {
            registerUserCount: registerUserCount,
            guestUserCount: guestUserCount,
            teamVolume: teamVolumeTotal?.teamVolumeTotal ?? 0,
            totalOrderAmt: totalOrderAmt,
            registerUserCountToday: registerUserCountToday,
            guestUserCountToday: guestUserCountToday,
            teamVolumeTotalToday: teamVolumeTotalToday[0]?.total ?? 0,
            VolumeToday: VolumeToday
        }

        res.status(200).json({
            code: 200,
            msg: '查询成功',
            data: data
        })

    } catch {
        return res.status(500).json({ code: 500, msg: '网络错误,请稍后再试', data: null })
    }



})

module.exports = router;
/*
?? 只认 null / undefined，不会把 0 当成「没有值」。

a?.b 如果 a 有值，取 a.b；如果 a 是 null/undefined，就别往下取了，结果是 undefined。」
等价 a == null ? undefined : a.b
（== null 同时匹配 null 和 undefined）

?? 0 — 空值合并
左边是 null 或 undefined 时用 0；否则用左边的值。

都是针对 null 和 undefined 的「保护」
*/
