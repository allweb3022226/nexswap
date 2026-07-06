

const mongoose  = require('mongoose')

const {DBHOST,DBPORT,DBNAME} = require('../config/config.js')


module.exports = function(task){


//连接mongodb服务
mongoose.connect(`mongodb://${DBHOST}:${DBPORT}/${DBNAME}`)


//连接成功的回调,回调函数只执行一次
mongoose.connection.once('open',()=>{
    task()

})


//设置连接错误回调
mongoose.connection.on('error',(error)=>{
    console.log('连接失败',error);
    
})
//设置连接关闭的回调
mongoose.connection.on('close',()=>{
    console.log('连接关闭');
    
})

}