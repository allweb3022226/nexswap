//交易估算
const router = require('express').Router();
const changellyClient = require('../../../services/changelly');
const OrderModel = require('../../../models/OrderModel')
const { createOrderLimiter } = require('../../../middlewares/rateLimit')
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
        amountExpectedFrom: String(result.amountExpectedFrom),
        amountExpectedTo: result.amountExpectedTo,
        networkFee: result.networkFee,
        fromCoin: result.fromCoin,
        fromNetwork: result.fromNetwork,
        toCoin: result.toCoin,
        toNetwork: result.toNetwork,
        fromImage: result.fromImage,
        toImage: result.toImage,
        rate:result.rate,
        raw: result
    };

    if (result.rate != null && String(result.rate).trim() !== '') {
        orderDoc.rate = String(result.rate)
    }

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
            projection: {raw: 0,__v: 0, guest_id: 0,identity_type: 0} //排除不能0 和1 混合使用
         }
    ).lean();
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

//浮动汇率交易估算
router.post('/estimate/float-rate', async function(req, res) {
    //获得参数
    const { from, to, amountFrom} = req.body;

    //参数校验
    if (!from || !to || !amountFrom) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，from/to/amountFrom 均为必填',
            data: null
        });
    }

    const params = {
        from: String(from).trim().toLowerCase(),
        to: String(to).trim().toLowerCase(),
        amountFrom: String(amountFrom).trim()
    };


    try {
        // 单笔对象请求，便于在错误场景拿到官方 error.data
        const estimate_result = await changellyClient.getExchangeAmount(params);

        if (!estimate_result) {
            // 上游未返回有效估算结果
            return res.status(400).json({
                code: -32602,
                msg: '估算失败',
                upstreamCode: -32602,
                upstreamMessage: 'Invalid amount for pair or pair not available',
                upstreamData: null,
                limitInfo: null,
                data: null
            });
        }

        
        //获得最终用户所得数量
        estimate_result.amountTo = String(Number(estimate_result.amountTo)- Number(estimate_result.networkFee))
        // 业务汇率计算
        estimate_result.rate = String(Number(estimate_result.amountTo)/Number(estimate_result.amountFrom));
        //console.log(estimate);
        const estimate = {
            from: estimate_result?.from,
            to: estimate_result?.to,
            //networkFee: estimate_result?.networkFee,
            amountFrom: estimate_result?.amountFrom,
            amountTo: estimate_result?.amountTo,
            max: estimate_result?.max,
            maxFrom: estimate_result?.maxFrom,
            maxTo: estimate_result?.maxTo,
            min: estimate_result?.min,
            minFrom: estimate_result?.minFrom,
            minTo: estimate_result?.minTo,
            rate: estimate_result?.rate
        }
        

        return res.status(200).json({
            code: 200,
            msg: '估算成功',
            data: estimate
        });
    } catch (error) {
        const upstreamCode = typeof error?.upstreamCode === 'undefined' ? null : error.upstreamCode;
        const upstreamMessage = error?.upstreamMessage || error?.message || '未知错误';
        const upstreamData = typeof error?.upstreamData === 'undefined' ? null : error.upstreamData;
        const limitInfo = normalizeLimitInfo(upstreamData);
        const httpStatus = (upstreamCode === -32602 || upstreamCode === -32600) ? 200 : 502;

        return res.status(httpStatus).json({
            code: upstreamCode || 500,
            msg: '估算失败',
            upstreamCode: upstreamCode,
            upstreamMessage: upstreamMessage,
            upstreamData: upstreamData,
            limitInfo: limitInfo,


        });
    }
});

// 创建交易有退款功能
router.post('/transaction/create_float_order', createOrderLimiter, optionalAuth, async function(req, res) {
    const {
        from,
        to,
        amountFrom,
        address,
        refundAddress,
        refundExtraId,
        rate,
        fromCoin,
        fromNetwork,
        toCoin,
        toNetwork,
        fromImage,
        toImage
    } = req.body;

    const optionalString = (v) => {
        if (v == null) return null;
        const s = String(v).trim();
        return s === '' ? null : s;
    };
    

    if (!from || !to || !amountFrom || !address) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，from/to/amountFrom/address 均为必填',
            data: null
        });
    }
    

    const params = {
        from: String(from).trim().toLowerCase(),
        to: String(to).trim().toLowerCase(),
        amountFrom: String(amountFrom).trim(),
        address: String(address).trim(),
        //如果不传退款地址,就不要传参数.
        // refundAddress: String(refundAddress).trim(),
        // refundExtraId: String(refundExtraId).trim(),
        

    };
    console.log(params);
    
    
    const refAddr = optionalString(refundAddress);
    if (refAddr) params.refundAddress = refAddr;
    const refExtra = optionalString(refundExtraId);
    if (refAddr && refExtra) params.refundExtraId = refExtra;

    try {
        const identity = await resolveOrderIdentity(req);
        const result = await changellyClient.createTransaction(params);
        console.log(result);
        // 汇率固定使用估算接口传入值；后续状态轮询不再覆盖它
        const estimateRate = optionalString(rate)
        result.rate = estimateRate || ''
        // 到账与 status/sync 快照一致（扣链上费）
        result.amountExpectedTo = String(Number(result.amountExpectedTo) - Number(result.networkFee))
        // from/to 的 coin 与网络字段统一清洗（空值落为 null）
        result.fromCoin = optionalString(fromCoin);
        result.fromNetwork = optionalString(fromNetwork);
        result.toCoin = optionalString(toCoin);
        result.toNetwork = optionalString(toNetwork);
        result.fromImage = optionalString(fromImage);
        result.toImage = optionalString(toImage);
        

        //把result插入数据库
        let insertdata = await saveOrderSnapshot(result, identity);
        console.log(insertdata);
        

        return res.status(200).json({
            code: 200,
            msg: '创建成功',
            data: insertdata
        });
    } catch (error) {
        const upstreamCode = typeof error?.upstreamCode === 'undefined' ? null : error.upstreamCode;
        const upstreamMessage = error?.upstreamMessage || error?.message || '未知错误';
        const upstreamData = typeof error?.upstreamData === 'undefined' ? null : error.upstreamData;
        const limitInfo = normalizeLimitInfo(upstreamData);
        const httpStatus = (upstreamCode === -32602 || upstreamCode === -32600) ? 400 : 502;

        return res.status(httpStatus).json({
            code: upstreamCode || 500,
            msg: '创建交易失败',
            upstreamCode: upstreamCode,
            upstreamMessage: upstreamMessage,
            upstreamData: upstreamData,
            limitInfo: limitInfo,
            data: null
        });
    }
});




module.exports = router;

