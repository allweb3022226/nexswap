const router = require('express').Router();
const TokenInfoModel = require('../../../models/TokenInfoModel');
const changellyClient = require('../../../services/changelly');

// 统一返回字段，避免前端收到多余数据
const projection = {
    _id: 0,
    //name: 1,
    ticker: 1,
    fullName: 1,
    //enabled: 1,
    //enabledFrom: 1,
    //enabledTo: 1,
    //fixRateEnabled: 1,
    //image: 1,
    localImage: 1,
    network: 1,
    //blockchain: 1,
    //protocol: 1,
    coin: 1,
    extraIdName: 1
};
// 1) 默认未开启 fixedRate：首屏 from 列表
//    优化点：首屏仅返回 50 条，避免一次性加载过多数据导致响应慢/渲染卡顿
//    前端可通过 limit/offset 继续分页拉取后续数据

//from列表,根据固定汇率是否开启来查询.
router.post('/pairs/init/from-options', async function(req, res) {
    // 兼容前端传 boolean / string；true 表示固定汇率，否则按浮动汇率处理
    const fixRateEnabled = req.body.fixRateEnabled === true || req.body.fixRateEnabled === 'true';

    const limit = Math.min(Math.max(Number(req.body.limit || 50), 1), 500);
    const offset = Math.max(Number(req.body.offset || 0), 0);

    const dbQuery = {
        enabled: true,
        enabledFrom: true
    };

    //给对象加键值对
    if (fixRateEnabled) {
        dbQuery.fixRateEnabled = true;
    }

    try {
        const rows = await TokenInfoModel.find(dbQuery, projection)
            .sort({ rank: -1, ticker: 1, network: 1, blockchain: 1 })
            .skip(offset)
            .limit(limit + 1)
            .lean();
        const hasMore = rows.length > limit;
        const data = hasMore ? rows.slice(0, limit) : rows;

        return res.status(200).json({
            code: 200,
            msg: '查询成功',
            data: data,
            pagination: {
                limit,
                offset,
                returned: data.length,
                hasMore,
                nextOffset: offset + data.length
            }
        });
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '查询失败',
            data: error.message
        });
    }
});

// 2) 默认未开启 fixedRate：首屏 to 列表
router.post('/pairs/init/to-options', async function(req, res) {

    // 兼容前端传 boolean / string；true 表示固定汇率，否则按浮动汇率处理
    const fixRateEnabled = req.body.fixRateEnabled === true || req.body.fixRateEnabled === 'true';
    const limit = Math.min(Math.max(Number(req.body.limit || 100), 1), 500);
    const offset = Math.max(Number(req.body.offset || 0), 0);

    try {
        const dbQuery = {
            enabled: true,
            enabledTo: true
        };

        if (fixRateEnabled) {
            dbQuery.fixRateEnabled = true;
        }
        if (req.body.keyword) {
            const re = new RegExp(String(req.body.keyword).trim(), 'i');
            dbQuery.$or = [
                { ticker: re },
                { fullName: re },
                { name: re },
                { network: re },
                { blockchain: re }
            ];
        }

        const rows = await TokenInfoModel.find(dbQuery, projection)
            .sort({ rank: -1, ticker: 1, network: 1, blockchain: 1 })
            .skip(offset)
            .limit(limit + 1)
            .lean();

        const hasMore = rows.length > limit;
        const data = hasMore ? rows.slice(0, limit) : rows;

        return res.status(200).json({
            code: 200,
            msg: '查询成功',
            data: data,
            pagination: {
                limit,
                offset,
                returned: data.length,
                hasMore,
                nextOffset: offset + data.length
            }
        });
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '查询失败',
            data: error.message
        });
    }
});



// 用户先选 from to txType 确定是否是正常交易对
router.post('/pairs/check-pairs', async function(req, res) {
    const from = String(req.body.from || '').trim().toLowerCase();
    const to = String(req.body.to || '').trim().toLowerCase();
    // 兼容前端传 boolean / string；true 时按 fixed 校验，否则不传 txType
    const fixRateEnabled = req.body.fixRateEnabled === true || req.body.fixRateEnabled === 'true';

    const limit = Math.min(Math.max(Number(req.body.limit || 100), 1), 500);
    const offset = Math.max(Number(req.body.offset || 0), 0);

    // 参数校验
    if (!from || !to) {
        return res.status(400).json({
            code: 400,
            msg: '缺少参数 from 或 to',
            data: null
        });
    }

    const params = { from: from, to: to };
    if (fixRateEnabled) {
        params.txType = 'fixed';
    }

    try {
        // 使用 from + to 校验交易对是否存在；fixed 模式才传 txType=fixed
        const pairs = await changellyClient.getPairs(params);
        const pairExists = Array.isArray(pairs) && pairs.length > 0;

        // 交易对存在
        if (pairExists) {
            return res.status(200).json({
                code: 200,
                msg: '该交易对存在',
                data: pairs
            });
        }else{
            return res.status(32602).json({
                code:32602,
                msg:"该交易对不存在"
            })
        }

        

       
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '查询失败',
            data: error.message
        });
    }
});

//根据用户输入coin模糊搜索
router.post('/pairs/search-coins', async function(req, res) {
    const keyword = String(req.body.keyword || '').trim();
    //是否是固定汇率
    const fixRateEnabled = req.body.fixRateEnabled === true || req.body.fixRateEnabled === 'true';
    //是from 还是 to
    const direction = String(req.body.direction || '').trim().toLowerCase(); // from | to
    const limit = Math.min(Math.max(Number(req.body.limit || 50), 1), 500);
    const offset = Math.max(Number(req.body.offset || 0), 0);

    if (!keyword) {
        return res.status(400).json({
            code: 400,
            msg: '缺少参数 keyword',
            data: null
        });
    }
    if (direction !== 'from' && direction !== 'to') {
        return res.status(400).json({
            code: 400,
            msg: '参数 direction 仅支持 from 或 to',
            data: null
        });
    }

    try {
        const dbQuery = {
            enabled: true
        };

        if (direction === 'from') {
            dbQuery.enabledFrom = true;
        } else {
            dbQuery.enabledTo = true;
        }

        if (fixRateEnabled) {
            dbQuery.fixRateEnabled = true;
        }

        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(escapedKeyword, 'i');
        dbQuery.$and = [
            {
                $or: [
                    //{ ticker: re },
                    //{ fullName: re },
                    { name: re },
                    { coin: re },
                    //{ network: re },
                    //{ blockchain: re }
                ]
            }
        ];

        const rows = await TokenInfoModel.find(dbQuery, projection)
            .sort({ ticker: 1, network: 1, blockchain: 1 })
            .skip(offset)
            .limit(limit + 1)
            .lean();

        const hasMore = rows.length > limit;
        const data = hasMore ? rows.slice(0, limit) : rows;

        return res.status(200).json({
            code: 200,
            msg: '查询成功',
            data: data,
            pagination: {
                limit,
                offset,
                returned: data.length,
                hasMore,
                nextOffset: offset + data.length
            }
        });
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '查询失败',
            data: error.message
        });
    }
});


module.exports = router;