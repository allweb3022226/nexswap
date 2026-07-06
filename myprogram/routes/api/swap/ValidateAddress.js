const router = require('express').Router();
const changellyClient = require('../../../services/changelly');

function optionalString(value) {
    if (value == null) return null;
    const text = String(value).trim();
    return text === '' ? null : text;
}

// 地址校验（Changelly validateAddress）
router.post('/address/validate', async function(req, res) {
    const { currency, address, extraId } = req.body || {};

    if (!currency || !address) {
        return res.status(400).json({
            code: 400,
            msg: '参数缺失，currency/address 均为必填',
            data: null
        });
    }

    const params = {
        currency: String(currency).trim().toLowerCase(),
        address: String(address).trim()
    };

    const normalizedExtraId = optionalString(extraId);
    if (normalizedExtraId) {
        params.extraId = normalizedExtraId;
    }

    try {
        const result = await changellyClient.validateAddress(params);
        return res.status(200).json({
            code: 200,
            msg: '校验成功',
            data: result
        });
    } catch (error) {
        return res.status(500).json({
            code: 500,
            msg: '校验失败',
            data: error.message
        });
    }
});

module.exports = router;
