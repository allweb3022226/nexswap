'use strict';

/**
 * 管理员认证
 *
 * POST /api/admin/register  body: { username, password }  首次创建管理员
 * POST /api/admin/login     body: { username, password }  登录并签发 JWT
 */

const router = require('express').Router();
const AdminModel = require('../../../models/AdminModel')
const bcrypt = require('bcrypt')
const { createAccessToken } = require('../../../services/auth/token')
const { authLimiter } = require('../../../middlewares/rateLimit')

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


module.exports = router;
/*
向前缩进,shift tab
格式化:shift alt f
错误:401
不存在:404
禁用:403
服务器错误:500

*/
