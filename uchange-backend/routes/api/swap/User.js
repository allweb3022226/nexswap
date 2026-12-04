const mongoose = require('mongoose')
const UserModel = require('../../../models/UserModel')
const router = require('express').Router()
const bcrypt = require('bcrypt')
const { createAccessToken } = require('../../../services/auth/token')
const { authLimiter } = require('../../../middlewares/rateLimit')



//注册路由
router.post('/register', authLimiter, async(req, res) => {
    //获得请求体的数据
    const { username, password } = req.body;
    
    //表单验证
    if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    try {
        //密码加密
        const hashedPassword = await bcrypt.hash(password, 10);

        //插入数据库
        let data = await UserModel.create({username: username, password: hashedPassword });
        
        console.log('注册成功:', data.username);
        res.status(201).json({
            message: '注册成功', 
            user: {
                id: data.id,
                username: data.username
            }
        });

    } catch (error) {
        console.error('注册失败:', error.message);
        // 处理唯一性冲突等错误.11000 是 mongoose 提供的错误码
        if (error.code === 11000) {
            return res.status(409).json({
                error: '用户名已存在'
            });
        }
        // 处理验证错误 (ValidationError 是 Mongoose 在数据不符合 Schema 定义的规则时抛出的错误。)
        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: '数据格式验证失败' });
        }
        // 其他错误返回通用错误信息
        res.status(500).json({ error: '服务器错误，请稍后重试' });
    }
})


//登入
router.post("/login", authLimiter, async(req, res) => {
    //获得数据
    const { username, password } = req.body;

    //校验表单
    if (!username || !password) {
        return res.status(400).json({ msg: '输入不能为空' });
    }

    //从数据库找数据
    try {
        // 先根据用户名查找用户
        const data = await UserModel.findOne({ username });
                
        // 检查用户是否存在
        if (!data) {
            console.log("登录失败：用户不存在");
            return res.status(404).json({ msg: "用户不存在" });
        }
                
        // 用户存在，比对密码（使用 bcrypt）
        const isMatch = await bcrypt.compare(password, data.password);
        
        if (!isMatch) {
            console.log("登录失败：密码错误");
            return res.status(401).json({ msg: "密码错误" });
        }
                
        // 密码正确，登录成功
        console.log(`登录成功：${data}`);

        const token = createAccessToken(data)

        res.status(200).json({
            msg: '登入成功',
            data: {
                id: data.id,
                username: data.username,
                token,
                tokenType: 'Bearer',
            }
        });



                
    } catch (error) {
        console.error("登入出错，请稍后再试:", error.message);
        res.status(500).json({ error: '服务器错误，请稍后重试' });
    }
})


module.exports = router


/*
200 - 登录成功
201 - 注册成功
400 - 参数错误
401 - 密码错误
404 - 用户不存在
409 - 用户名冲突
500 - 服务器错误




*/