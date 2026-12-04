// 获取交易记录（Changelly getTransactions）
const router = require('express').Router();
const changellyClient = require('../../../services/changelly');
const { transactionsQueryLimiter } = require('../../../middlewares/rateLimit');

function normalizeSingleString(value, fieldName) {
    if (value == null) return null;
    if (Array.isArray(value)) {
        throw new Error(`${fieldName} 仅支持单值，不支持数组`);
    }
    const text = String(value).trim();
    return text === '' ? null : text;
}


//新增根据id查询
router.post('/transactions/get-by-id', transactionsQueryLimiter, async function(req, res) {
    try {
        const normalizedId = normalizeSingleString(req.body && req.body.id, 'id');
        if (!normalizedId) {
            return res.status(400).json({
                code: 400,
                msg: '参数缺失，id 为必填',
                data: null
            });
        }

        const list = await changellyClient.getTransactions({ id: normalizedId });
        const transaction = list[0] || null;
        return res.status(200).json({
            code: 200,
            msg: transaction ? '根据 id 查询成功' : '查询成功，但未找到对应交易',
            data: transaction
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
            msg: '根据 id 查询失败',
            data: error.message
        });
    }
});

//根据多个参数查询
router.post('/transactions/get', transactionsQueryLimiter, async function(req, res) {
    try {
        const {
            id,
            status,
            currency,
            address,
            payoutAddress,
            extraId,
            since,
            before,
            limit,
            offset
        } = req.body || {};

        const params = {};

        const normalizedId = normalizeSingleString(id, 'id');
        if (normalizedId) params.id = normalizedId;

        const normalizedStatus = normalizeSingleString(status, 'status');
        if (normalizedStatus) params.status = normalizedStatus;

        const normalizedCurrency = normalizeSingleString(currency, 'currency');
        if (normalizedCurrency) params.currency = normalizedCurrency.toLowerCase();

        const normalizedAddress = normalizeSingleString(address, 'address');
        if (normalizedAddress) params.address = normalizedAddress;

        const normalizedPayoutAddress = normalizeSingleString(payoutAddress, 'payoutAddress');
        if (normalizedPayoutAddress) params.payoutAddress = normalizedPayoutAddress;

        const normalizedExtraId = normalizeSingleString(extraId, 'extraId');
        if (normalizedExtraId) params.extraId = normalizedExtraId;

        if (since != null && String(since).trim() !== '') {
            const sinceNumber = Number(since);
            if (!Number.isFinite(sinceNumber) || sinceNumber < 0) {
                return res.status(400).json({
                    code: 400,
                    msg: 'since 必须是非负数字（微秒时间戳）',
                    data: null
                });
            }
            params.since = Math.trunc(sinceNumber);
        }

        if (before != null && String(before).trim() !== '') {
            const beforeNumber = Number(before);
            if (!Number.isFinite(beforeNumber) || beforeNumber < 0) {
                return res.status(400).json({
                    code: 400,
                    msg: 'before 必须是非负数字（微秒时间戳）',
                    data: null
                });
            }
            params.before = Math.trunc(beforeNumber);
        }

        if (limit != null && String(limit).trim() !== '') {
            const limitNumber = Number(limit);
            if (!Number.isFinite(limitNumber) || limitNumber <= 0) {
                return res.status(400).json({
                    code: 400,
                    msg: 'limit 必须是正整数',
                    data: null
                });
            }
            params.limit = Math.min(Math.trunc(limitNumber), 100);
        }

        if (offset != null && String(offset).trim() !== '') {
            const offsetNumber = Number(offset);
            if (!Number.isFinite(offsetNumber) || offsetNumber < 0) {
                return res.status(400).json({
                    code: 400,
                    msg: 'offset 必须是非负整数',
                    data: null
                });
            }
            params.offset = Math.trunc(offsetNumber);
        }

        const result = await changellyClient.getTransactions(params);
        return res.status(200).json({
            code: 200,
            msg: '查询交易成功',
            data: result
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
            msg: '查询交易失败',
            data: error.message
        });
    }
});


//查询状态
router.post('/transactions/status', async function(req, res) {
    try {
        const normalizedId = normalizeSingleString(req.body && req.body.id, 'id');
        if (!normalizedId) {
            return res.status(400).json({
                code: 400,
                msg: '参数缺失，id 为必填',
                data: null
            });
        }

        const status = await changellyClient.getStatus({ id: normalizedId });
        return res.status(200).json({
            code: 200,
            msg: '查询状态成功',
            data: {
                id: normalizedId,
                status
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


module.exports = router;