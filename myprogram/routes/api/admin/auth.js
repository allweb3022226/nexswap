'use strict';

/**
 * 管理员认证
 *
 * POST /api/admin/register  body: { username, password }  首次创建管理员
 * POST /api/admin/login          body: { username, password }  登录并签发 JWT
 * POST /api/admin/change-password  body: { newPassword }  需 Bearer token
 */

const router = require('express').Router();
const AdminModel = require('../../../models/AdminModel')
const bcrypt = require('bcrypt')
const { createAccessToken } = require('../../../services/auth/token')
const { authLimiter } = require('../../../middlewares/rateLimit')
const checkToken = require('../../../middlewares/checkTokenMiddle')

// 注册管理员（首次初始化用）
router.post('/register', authLimiter, async (req, res) => {
    try {
        //1.解构
        const { username, password } = req.body || {}
        //2.处理参数
        const adminName = username != null ? String(username).trim() : ''
        const adminPassword = password != null ? String(password).trim() : ''

        //3. 参数校验
        if (!adminName || !adminPassword) {
            return res.status(400).json({ code: 400, msg: '参数为空', data: null })
        }
        if (adminName.length < 3 || adminName.length > 50) {
            return res.status(400).json({ code: 400, msg: '用户名长度需 3-50 位', data: null })
        }
        if (adminPassword.length < 6) {
            return res.status(400).json({ code: 400, msg: '密码至少 6 位', data: null })
        }

        const exists = await AdminModel.findOne({ username: adminName }).select('_id').lean()
        if (exists) {
            return res.status(409).json({ code: 409, msg: '用户名已存在', data: null })
        }

        const adminPasswordHash = await bcrypt.hash(adminPassword, 10)
        const admin = await AdminModel.create({
            username: adminName,
            password: adminPasswordHash,
        })

        return res.status(201).json({
            code: 201,
            msg: '注册成功',
            data: {
                id: String(admin._id),
                username: admin.username,
                role: admin.role,
            },
        })
    } catch (err) {
        if (err?.code === 11000) {
            return res.status(409).json({ code: 409, msg: '用户名已存在', data: null })
        }
        return res.status(500).json({ code: 500, msg: '服务器错误,请稍后再试', data: null })
    }
})

router.post('/login', authLimiter, async (req, res) => {
    try {
        //1.解构
        const { username, password } = req.body || {}

        //2.参数洗干净
        const adminName = username ? String(username).trim() : ''
        const adminPassword = password ? String(password).trim() : ''

        //3. 必填校验
        if (!adminName || !adminPassword) {
            return res.status(400).json({ code: 400, msg: '输入为空', data: null })
        }

        //4. 查表+校验
        let admin

        admin = await AdminModel.findOne({ username: adminName })
        if (!admin) {
            return res.status(404).json({ code: 404, msg: '用户不存在' })
        }
        if (admin.status === 'disabled') {
            return res.status(403).json({ code: 403, msg: '账号已禁用' })
        }


        //5. 密码比较
        const result = await bcrypt.compare(adminPassword, admin.password)
        if (!result) {
            return res.status(401).json({ code: 401, msg: '密码错误' })
        }

        //6. 签发JWT
        const token = createAccessToken(admin)
        return res.status(200).json({
            code: 200,
            msg: '登入成功',
            data: {
                id: admin.id,
                username: admin.username,
                role: admin.role,
                token,
                tokenType: 'Bearer'
            }
        })
    } catch {
        return res.status(500).json({
            code: 500,
            msg: '服务器错误,请稍后再试'
        })
    }

})

// POST /api/admin/change-password — 修改当前登录管理员密码
router.post('/change-password', authLimiter, checkToken, async (req, res) => {
  try {
    // 步骤 1：取当前管理员 id（checkToken 写入 req.user）
    const adminId = req.user._id;
    const { newPassword } = req.body || {};

    // 步骤 2：参数清洗
    const password = newPassword != null ? String(newPassword).trim() : '';

    // 步骤 3：校验新密码
    if (!password || password.length < 6) {
      return res.status(400).json({
        code: 400,
        msg: '密码至少 6 位',
        data: null,
      });
    }

    // 步骤 4：确认是 admins 表中的有效账号
    const adminUser = await AdminModel.findById(adminId)
      .select('role status')
      .lean();

    if (!adminUser) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }
    if (adminUser.status === 'disabled') {
      return res.status(403).json({ code: 403, msg: '账号已禁用', data: null });
    }

    // 步骤 5：加密并写库
    const passwordHashed = await bcrypt.hash(password, 10);
    await AdminModel.updateOne(
      { _id: adminId },
      { $set: { password: passwordHashed } }
    );

    return res.status(200).json({
      code: 200,
      msg: '更新密码成功',
      data: null,
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '更新失败,请稍后再试',
      data: null,
    });
  }
});

module.exports = router;
/*
向前缩进,shift tab
格式化:shift alt f
错误:401
不存在:404
禁用:403
服务器错误:500

*/
