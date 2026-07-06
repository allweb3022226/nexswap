'use strict';

/**
 * 邀请绑定路由（挂载前缀 /api/invite）
 *
 *   POST /api/invite/bind — 接受邀请码，建档并绑定上级（ref 必填）
 *
 * 分享链接示例：https://www.uchange.cc/?ref=ENBGLY
 * 前端捕获 ref 后调用本接口，再跳转 /swap（无落地页）
 */

const router = require('express').Router();
const { authLimiter } = require('../../../middlewares/rateLimit');
const {
  bindInviteByRef,
  InvalidInviteCodeError,
} = require('../../../services/user/inviteBind');

// POST /api/invite/bind — 接受邀请并绑定上级
router.post('/bind', authLimiter, async function (req, res) {
  try {
    // 步骤 1：读取参数（ref 必填；guest_id 可选，用于复用本机游客档案）
    const ref = req.body.ref != null ? String(req.body.ref).trim() : '';
    const guestId = req.body.guest_id ? String(req.body.guest_id).trim() : '';

    if (!ref) {
      return res.status(400).json({
        code: 400,
        msg: 'ref 为必填',
        data: null,
      });
    }

    // 步骤 2：绑定上级（首次建档写 parentId，已有档案则幂等返回）
    const data = await bindInviteByRef({
      ref,
      guestId: guestId || undefined,
    });

    // 步骤 3：返回绑定结果
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data,
    });
  } catch (error) {
    if (error instanceof InvalidInviteCodeError) {
      return res.status(400).json({
        code: 400,
        msg: error.message,
        data: null,
      });
    }
    if (error && error.code === 'REF_REQUIRED') {
      return res.status(400).json({
        code: 400,
        msg: 'ref 为必填',
        data: null,
      });
    }
    return res.status(500).json({
      code: 500,
      msg: '邀请绑定失败',
      data: null,
    });
  }
});

module.exports = router;
