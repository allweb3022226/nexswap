// 固定汇率交易估算
const router = require('express').Router();
const changellyClient = require('../../../services/changelly');
const OrderModel = require('../../../models/OrderModel');
const { createOrderLimiter } = require('../../../middlewares/rateLimit');
const optionalAuth = require('../../../middlewares/optionalAuthMiddle');
const { resolveOrderIdentity } = require('../../../services/swap/resolveOrderIdentity');

async function saveOrderSnapshot(result, identity) {
    if (!result || !result.id) return;

    const orderDoc = {
        id: result.id,
        identity_type: identity?.identityType || 'anonymous',
        createdAt: result.createdAt,
        type: result.type,
        status: result.status,
        currencyFrom: result.currencyFrom,
        currencyTo: result.currencyTo,
        payinAddress: result.payinAddress,
        payinExtraId: result.payinExtraId,
        payoutAddress: result.payoutAddress,
        payoutExtraId: result.payoutExtraId,
        refundAddress: result.refundAddress,
        refundExtraId: result.refundExtraId,
        amountExpectedFrom: result.amountExpectedFrom != null ? String(result.amountExpectedFrom) : null,
        amountExpectedTo: result.amountExpectedTo,
        networkFee: result.networkFee,
        payTill: result.payTill,   //新增对应 coin 和网络
        fromCoin: result.fromCoin,
        fromNetwork: result.fromNetwork,
        toCoin: result.toCoin,
        toNetwork: result.toNetwork,
        fromImage: result.fromImage,
        toImage: result.toImage,
        rate: result.rate,
        raw: result
    };

    if (identity?.userId) {
        orderDoc.user_id = identity.userId;
    }

    if (identity?.guestId) {
        orderDoc.guest_id = identity.guestId;
    }

    if (!identity?.userId) {
        orderDoc.settlementStatus = 'skipped';
        orderDoc.settlementError = '匿名订单不参与分佣结算';
    }

    return await OrderModel.findOneAndUpdate(
        { id: result.id },
        { $set: orderDoc },
        { upsert: true, 
            returnDocument: 'after', 
            setDefaultsOnInsert: true,
            projection: {raw: 0,__v: 0, guest_id: 0,identity_type: 0} //排除
         }
    );
}

function normalizeLimitInfo(upstreamData) {
    const limits = upstreamData && upstreamData.limits ? upstreamData.limits : null;
    if (!limits) return null;

    return {
        maxFrom: limits.max && limits.max.from ? limits.max.from : null,
        maxTo: limits.max && limits.max.to ? limits.max.to : null,
        minFrom: limits.min && limits.min.from ? limits.min.from : null,
        minTo: limits.min && limits.min.to ? limits.min.to : null
    };
}

function buildUnifiedRateData(source, rate, extra) {
    const ext = extra || {};
    const r = rate || {};
    return {
        source: source,
        id: r.id || null,
        result: r.result || null,
        from: r.from || null,
        to: r.to || null,
        networkFee: r.networkFee || null,
        max: r.max || null,
        min: r.min || null,
        maxFrom: r.maxFrom || null,
        minFrom: r.minFrom || null,
        maxTo: r.maxTo || null,
        minTo: r.minTo || null,
        amountFrom: typeof r.amountFrom === 'undefined' ? null : r.amountFrom,
        amountTo: typeof r.amountTo === 'undefined' ? null : r.amountTo,
        expiredAt: typeof r.expiredAt === 'undefined' ? null : r.expiredAt,
        limitInfo: ext.limitInfo || null,
        upstreamCode: typeof ext.upstreamCode === 'undefined' ? null : ext.upstreamCode,
        upstreamMessage: typeof ext.upstreamMessage === 'undefined' ? null : ext.upstreamMessage,
        upstreamData: typeof ext.upstreamData === 'undefined' ? null : ext.upstreamData
    };
}


//估算固定汇率
router.post('/estimate/fixed-rate', async function(req, res) {
    const { from, to, amountFrom, amountTo } = req.body;

    if (!from || !to) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，from/to 均为必填',
            data: null
        });
    }

    const hasAmountFrom = amountFrom !== undefined && amountFrom !== null && String(amountFrom).trim() !== '';
    const hasAmountTo = amountTo !== undefined && amountTo !== null && String(amountTo).trim() !== '';

    // 文档要求 amountFrom 与 amountTo 必须二选一
    if ((hasAmountFrom && hasAmountTo) || (!hasAmountFrom && !hasAmountTo)) {
        return res.status(400).json({
            code: 400,
            msg: 'amountFrom 与 amountTo 必须二选一',
            data: null
        });
    }

    //处理传参
    const params = {
        from: String(from).trim().toLowerCase(),
        to: String(to).trim().toLowerCase()
    };
    //如果amountfrom 和 amountto 有其中一个就加入到params对象中
    if (hasAmountFrom) params.amountFrom = String(amountFrom).trim();
    if (hasAmountTo) params.amountTo = String(amountTo).trim();
    console.log(params);
    

    try {
        // 按官方要求，固定汇率估算 params 以数组传入
        const estimateList = await changellyClient.getFixRateForAmount([params]);
        const estimate = estimateList[0] || null;
        console.log(`值为${estimateList}`,estimateList);
        

        //如果官方返回为空就掉用旧方法补充信息,正常就跳过
        let responseData;
        if (!estimate) {
            let fixRateInfo = null;
            let limitInfo = null;
            try {
                const fixRateRows = await changellyClient.getFixRate([{
                    from: String(from).trim().toLowerCase(),
                    to: String(to).trim().toLowerCase()
                }]);
                const fixRate = fixRateRows && fixRateRows[0] ? fixRateRows[0] : null;

                if (fixRate) {
                    fixRateInfo = {
                        id: fixRate.id,
                        result: fixRate.result,
                        from: fixRate.from,
                        to: fixRate.to,
                        networkFee: fixRate.networkFee,
                        max: fixRate.max,
                        min: fixRate.min,
                        maxFrom: fixRate.maxFrom,
                        minFrom: fixRate.minFrom,
                        maxTo: fixRate.maxTo,
                        minTo: fixRate.minTo,
                        expiredAt: fixRate.expiredAt
                    };
                    
                }
            } catch (_) {
                // 兜底：补查失败不影响主错误返回
            }

            return res.status(200).json({
                code: -32602,
                msg: '固定汇率估算失败',
                data: buildUnifiedRateData('fallback_fix_rate', fixRateInfo, {
                    limitInfo: limitInfo,
                    upstreamCode: -32602,
                    upstreamMessage: 'Invalid amount for pair or pair not available',
                    upstreamData: null
                })
            });
        }

        // 按官方文档返回固定汇率估算字段
        responseData = buildUnifiedRateData('estimate', estimate);

        return res.status(200).json({
            code: 200,
            msg: '固定汇率估算成功',
            data: responseData
        });
    } catch (error) {
        console.log(error);
        
        const upstreamCode = typeof error.upstreamCode === 'undefined' ? null : error.upstreamCode;
        const upstreamMessage = error.upstreamMessage || error.message || '未知错误';
        const upstreamData = typeof error.upstreamData === 'undefined' ? null : error.upstreamData;
        let limitInfo = normalizeLimitInfo(upstreamData);
        let fixRateInfo = null;
        const httpStatus = upstreamCode === -32602 ? 400 : 502;
        if (upstreamCode === -32602 && !limitInfo) {
            try {
                const fixRateRows = await changellyClient.getFixRate([{
                    from: String(from).trim().toLowerCase(),
                    to: String(to).trim().toLowerCase()
                }]);
                const fixRate = fixRateRows && fixRateRows[0] ? fixRateRows[0] : null;
                if (fixRate) {
                    fixRateInfo = {
                        id: fixRate.id,
                        result: fixRate.result,
                        from: fixRate.from,
                        to: fixRate.to,
                        networkFee: fixRate.networkFee,
                        max: fixRate.max,
                        min: fixRate.min,
                        maxFrom: fixRate.maxFrom,
                        minFrom: fixRate.minFrom,
                        maxTo: fixRate.maxTo,
                        minTo: fixRate.minTo,
                        expiredAt: fixRate.expiredAt
                    };
                    
                }
            } catch (_) {
                // 兜底：补查失败不影响主错误返回
            }
        }

        return res.status(httpStatus).json({
            code: upstreamCode || 500,
            msg: '固定汇率估算失败',
            data: buildUnifiedRateData('error', fixRateInfo, {
                limitInfo: limitInfo,
                upstreamCode: upstreamCode,
                upstreamMessage: upstreamMessage,
                upstreamData: upstreamData
            })
        });
    }
});

//查询固定汇率
router.post('/estimate/getFixRate', async function(req, res) {
    const { from, to } = req.body;

    if (!from || !to) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，from/to 均为必填',
            data: null
        });
    }

    const params = {
        from: String(from).trim().toLowerCase(),
        to: String(to).trim().toLowerCase()
    };

    try {
        // deprecated 方法：建议优先使用 getFixRateForAmount
        const rows = await changellyClient.getFixRate([params]);
        const item = rows[0] || null;

        if (!item) {
            return res.status(404).json({
                code: 404,
                msg: '未查询到固定汇率',
                data: null
            });
        }

        return res.status(200).json({
            code: 200,
            msg: '查询固定汇率成功',
            data: {
                id: item.id,
                result: item.result,
                from: item.from,
                to: item.to,
                networkFee: item.networkFee,
                max: item.max,
                maxFrom: item.maxFrom,
                maxTo: item.maxTo,
                min: item.min,
                minFrom: item.minFrom,
                minTo: item.minTo,
                expiredAt: item.expiredAt
            }
        });
    } catch (error) {
        const upstreamCode = typeof error.upstreamCode === 'undefined' ? null : error.upstreamCode;
        const upstreamMessage = error.upstreamMessage || error.message || '未知错误';
        const upstreamData = typeof error.upstreamData === 'undefined' ? null : error.upstreamData;
        const httpStatus = upstreamCode === -32602 ? 400 : 502;

        return res.status(httpStatus).json({
            code: upstreamCode || 500,
            msg: '查询固定汇率失败',
            upstreamCode: upstreamCode,
            upstreamMessage: upstreamMessage,
            upstreamData: upstreamData,
            data: upstreamData
        });
    }
});

// 创建固定订单（固定汇率 createFixTransaction）
router.post('/transaction/create_fix_order', createOrderLimiter, optionalAuth, async function(req, res) {
    const {
        from,
        to,
        address,
        refundAddress,
        amountFrom,
        amountTo,
        extraId,        //
        refundExtraId,
        fromAddress,
        fromExtraId,
        rateId,
        fromCoin,
        fromNetwork,
        toCoin,
        toNetwork,
        fromImage,
        toImage
        
    
    } = req.body;

    if (!from || !to  || !address || !refundAddress || !rateId) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，from/to/rateId/address/refundAddress 均为必填',
            data: null
        });
    }

    const hasAmountFrom = amountFrom !== undefined && amountFrom !== null && String(amountFrom).trim() !== '';
    const hasAmountTo = amountTo !== undefined && amountTo !== null && String(amountTo).trim() !== '';
    if ((hasAmountFrom && hasAmountTo) || (!hasAmountFrom && !hasAmountTo)) {
        return res.status(400).json({
            code: 400,
            msg: 'amountFrom 与 amountTo 必须二选一',
            data: null
        });
    }

    const params = {
        from: String(from).trim().toLowerCase(),
        to: String(to).trim().toLowerCase(),
        rateId: String(rateId).trim(),
        address: String(address).trim(),
        refundAddress: String(refundAddress).trim()
    };

    if (hasAmountFrom) params.amountFrom = String(amountFrom).trim();
    if (hasAmountTo) params.amountTo = String(amountTo).trim();

    const optionalString = (v) => {
        if (v == null) return null;
        const s = String(v).trim();
        return s === '' ? null : s;
    };

    const exId = optionalString(extraId);
    if (exId) params.extraId = exId;
    const refExId = optionalString(refundExtraId);
    if (refExId) params.refundExtraId = refExId;
    const fromAddr = optionalString(fromAddress);
    if (fromAddr) params.fromAddress = fromAddr;
    const fromExId = optionalString(fromExtraId);
    if (fromExId) params.fromExtraId = fromExId;

    try {
        const identity = await resolveOrderIdentity(req);
        const result = await changellyClient.createFixTransaction(params);
        //增加coin 和 对应网络到数据库
        result.fromCoin = optionalString(fromCoin);
        result.fromNetwork = optionalString(fromNetwork);
        result.toCoin = optionalString(toCoin);
        result.toNetwork = optionalString(toNetwork);
        result.fromImage = optionalString(fromImage);
        result.toImage = optionalString(toImage);
        

        let insertdata = await saveOrderSnapshot(result, identity);
        
        return res.status(200).json({
            code: 200,
            msg: '固定订单创建成功',
            data: insertdata
        });
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '固定订单创建失败',
            data: error.message
        });
    }
});


module.exports = router;
