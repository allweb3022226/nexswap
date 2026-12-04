
//导入mongoose
const mongoose = require('mongoose')


//设置集合中文档的属性以及属性值的类型
let MycardSchema = new mongoose.Schema({
                card_num:{    //卡id
                    type:Number,

                } ,
                creat_time:{   //单价
                    type:Number,
                } ,
                Safecode:{   //说明
                    type:Number,
                },
                Expiry_Date: {   
                    type:String
                 },
                Cumulative_Recharge:{
                    type:Number
                },
                Balance: {   
                    type:Number
                 },
                Locked:{
                    type:Boolean,
                    default:false
                },
                Cancel:{
                    type:Boolean,
                    default:false
                },
                userid:Number
                
                
            })
        
//创建模型对象  对文档操作的封装对象
let MycardModel = mongoose.model('mycard',MycardSchema)

