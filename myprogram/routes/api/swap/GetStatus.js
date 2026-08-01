const router = require('express').Router(); // Express 子路由
const changellyClient = require('../../../services/changelly'); // Changelly 状态 API
const OrderModel = require('../../../models/OrderModel'); // 本地订单快照
const { statusPollLimiter } = require('../../../middlewares/rateLimit'); // 轮询限流
/** finished 后快路径：异步触发结算；失败/未轮询由 SettlementReconcileJob 扫库兜底 */
const OrderSettlementWorker = require('../../../services/settlement/OrderSettlementWorker');

function normalizeSingleString(value, fieldName) {
    if (value == null) return null;
    if (Array.isArray(value)) {
        throw new Error(`${fieldName} 仅支持单值，不支持数组`);
    }
    const text = String(value).trim();
    return text === '' ? null : text;
}

function buildOrderSnapshot(tx, fallbackStatus) {
    return {
        id: tx.id,
        createdAt: tx.createdAt,
        type: tx.type,
        moneyReceived: tx.moneyReceived,
        moneySent: tx.moneySent,
        payinConfirmations: tx.payinConfirmations,
        status: tx.status || fallbackStatus,
        currencyFrom: tx.currencyFrom,
        currencyTo: tx.currencyTo,
        payinAddress: tx.payinAddress,
        payinExtraId: tx.payinExtraId,
        payinExtraIdName: tx.payinExtraIdName,
        payinHash: tx.payinHash,
        payoutAddress: tx.payoutAddress,
        payoutExtraId: tx.payoutExtraId,
        payoutExtraIdName: tx.payoutExtraIdName,
        payoutHash: tx.payoutHash,
        payoutHashLink: tx.payoutHashLink,
        refundAddress: tx.refundAddress,
        refundExtraId: tx.refundExtraId,
        refundHash: tx.refundHash,
        refundHashLink: tx.refundHashLink,
        amountExpectedFrom: tx.amountExpectedFrom != null ? String(tx.amountExpectedFrom) : null,
        amountExpectedTo: tx.amountExpectedTo != null ? String(tx.amountExpectedTo) : null, // 已扣网络费，原样入库供结算使用
        amountFrom: tx.amountFrom,
        amountTo: tx.amountTo,
        networkFee: tx.networkFee,
        changellyFee: tx.changellyFee,
        apiExtraFee: tx.apiExtraFee,
        totalFee: tx.totalFee,
        canPush: tx.canPush,
        canRefund: tx.canRefund,
        payTill: tx.payTill,
        raw: tx  // 保留 Changelly 原始响应；结算成交额直接读 amountExpectedTo
    };
}

/**
 * 快路径：订单变 finished 时异步结算（不阻塞 HTTP）
 * 兜底：SettlementReconcileJob 定时扫 pending/failed/processing 超时单
 */
function triggerSettlementIfFinished(orderId, status) {
    if (status !== 'finished') return; // 非终态不结算

    setImmediate(() => {
        OrderSettlementWorker.handle(orderId).catch((err) => {
            console.error('[settlement]', orderId, err.message || err);
        });
    });
}

// 查询订单状态 + 拉取最新详情并更新本地数据库
router.post('/transactions/status/sync', statusPollLimiter, async function(req, res) {
    try {
        const id = normalizeSingleString(req.body && req.body.id, 'id');
        if (!id) {
            return res.status(400).json({
                code: 400,
                msg: '参数缺失，id 为必填',
                data: null
            });
        }

        // 1) 先走 getStatus 获取最轻量实时状态
        const status = await changellyClient.getStatus({ id });
        console.log(status);
        

        const localOrder = await OrderModel.findOne({ id }, { status: 1 }).lean();
        const localStatus = localOrder && localOrder.status ? String(localOrder.status) : null;//三元运算符（条件 ? 值1 : 值2）
        const statusChanged = localStatus !== status;
        const resultFields = 'amountExpectedFrom amountExpectedTo createdAt refundAddress payinAddress payoutAddress refundExtraId status type updatedAt amountFrom amountTo rate payinHash payoutHash payoutHashLink updatedAt toCoin toImage toNetwork fromCoin fromImage fromNetwork';

        // 状态未变化：直接返回；结算兜底交给 SettlementReconcileJob，不在此重复触发
        if (!statusChanged) {
            const result = await OrderModel.findOne({ id }).select(resultFields).lean();

            return res.status(200).json({
                code: 200,
                msg: '状态未变化，未更新数据库',
                data: {
                    id,
                    status,
                    statusChanged: false,
                    list: [],
                    result
                }
            });
        }

        // 状态变化：再走 getTransactions 拉取最新详情并更新数据库
        const list = await changellyClient.getTransactions({ id });
        const latest = list[0] || null;
        let result;
        if (latest) {
            const snapshot = buildOrderSnapshot(latest, status);
            result = await OrderModel.findOneAndUpdate(
                { id },
                { $set: snapshot },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
                 ).select(resultFields);
            
            // 防止前端合并时用官方原始汇率覆盖掉我们在估算时存入的自定义汇率
            if (result && result.rate) {
                latest.rate = result.rate;
            }
        } else {
            result = await OrderModel.findOneAndUpdate(
                { id },
                { $set: { id, status, raw: { id, status } } },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
                 ).select(resultFields);
        }
        console.log(result);

        // 仅当状态发生变化且为 finished 时触发快路径结算
        if (status === 'finished') {
            triggerSettlementIfFinished(id, status);
        }
        
        return res.status(200).json({
            code: 200,
            msg: '查询并同步成功',
            data: {
                id,
                status,
                statusChanged: true,
                list,
                result
            }
        });
    } catch (error) {
        if (String(error.message || '').includes('仅支持单值，不支持数组')) {
            return res.status(400).json({
                code: 400,
                msg: error.message,
                data: null
            });
        }
        return res.status(500).json({
            code: 500,
            msg: '查询状态失败',
            data: error.message
        });
    }
});

router.post('/transactions/status/get_status', statusPollLimiter, async function (req, res) {
    try {
        const id = normalizeSingleString(req.body && req.body.id, 'id');
        if (!id) {
            return res.status(400).json({
                code: 400,
                msg: '参数缺失，id 为必填',
                data: null
            });
        }

        const status = await changellyClient.getTransactions({ id });
        return res.status(200).json({
            code: 200,
            msg: '查询成功',
            data: status
        });
    } catch (error) {
        if (String(error.message || '').includes('仅支持单值，不支持数组')) {
            return res.status(400).json({
                code: 400,
                msg: error.message,
                data: null
            });
        }
        const httpStatus = error.httpStatus || 500;
        return res.status(httpStatus).json({
            code: httpStatus,
            msg: '查询状态失败',
            data: error.message
        });
    }
});

module.exports = router;
