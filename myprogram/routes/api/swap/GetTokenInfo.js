const router = require('express').Router()
const TokenInfoModel = require('../../../models/TokenInfoModel')
const changellyClient = require('../../../services/changelly')


//通过 image、enabled、fullName获得一个uniqueKey,
function buildUniqueKey(item) {
  // 组合业务唯一键：同 ticker 在不同网络/协议下必须区分
  return [
    String(item.ticker || '').toUpperCase(),
    String(item.blockchain || ''),
    String(item.network || ''),
    String(item.protocol || ''),
    String(item.coin || '')
  ].join('|')
}

function normalizeToken(item) {
  // 统一字段名与类型，避免上游字段差异导致脏数据入库
  return {
    uniqueKey: buildUniqueKey(item),  //给每个数据增加一个唯一索引
    name: item.name || '',
    ticker: String(item.ticker || '').toUpperCase(),
    fullName: item.fullName || item.fullname || '',
    enabled: Boolean(item.enabled),
    enabledFrom: Boolean(item.enabledFrom),
    enabledTo: Boolean(item.enabledTo),
    fixRateEnabled: Boolean(item.fixRateEnabled),
    payinConfirmations: Number(item.payinConfirmations || 0),
    extraIdName: item.extraIdName || '',
    addressUrl: item.addressUrl || '',
    transactionUrl: item.transactionUrl || '',
    image: item.image || '',
    fixedTime: Number(item.fixedTime || 0),
    contractAddress: item.contractAddress || '',
    protocol: item.protocol || '',
    blockchain: item.blockchain || '',
    blockchainPrecision: Number(item.blockchainPrecision || 0),
    notifications: item.notifications || {},
    coin: item.coin || '',
    network: item.network || ''
  }
}

// function buildUpsertFilter(token) {
//   // 同步时按 uniqueKey 精准命中，避免跨网络币种相互覆盖
//   return {
//     uniqueKey: token.uniqueKey
//   }
// }

// 单次同步：供 HTTP 定时任务共用
async function syncCoinsOnce() {
  const remoteList = await changellyClient.getCurrenciesFull()
  if (!Array.isArray(remoteList)) {
    return { ok: false, msg: '上游返回格式异常' }
  }

  const ops = remoteList.map((item) => {
    const token = normalizeToken(item)
    return {
      updateOne: {
        filter: { uniqueKey: token.uniqueKey },
        update: { $set: token },
        upsert: true,
      },
    }
  })

  let writeResult = null
  if (ops.length > 0) {
    writeResult = await TokenInfoModel.bulkWrite(ops, { ordered: false })
  }

  
  return {
    ok: true,
    data: {
      total: remoteList.length,
      upserted: writeResult ? writeResult.upsertedCount : 0,
      modified: writeResult ? writeResult.modifiedCount : 0,
      matched: writeResult ? writeResult.matchedCount : 0,
    },
  }
}


//新增代币下载图标
async function syncCoinImage(url){
  

}

// 手动从 Changelly 获得代币列表数据,并同步到数据库
// router.post('/tokens/sync', async (req, res) => {
//   try {
//     const result = await syncCoinsOnce()
//     if (!result.ok) {
//       return res.status(500).json({
//         code: 500,
//         msg: result.msg || '同步失败',
//         data: null,
//       })
//     }
//     return res.status(200).json({
//       code: 200,
//       msg: '同步成功',
//       data: result.data,
//     })
//   } catch (error) {
//     return res.status(500).json({
//       code: 500,
//       msg: '同步失败',
//       data: error.message,
//     })
//   }
// })

/** 定时从上游同步代币入库；可与 HTTP 共用 syncCoinsOnce，内部用 running 防止 setInterval 与 async 叠跑 */
function startCoinsSyncTask() {
  const enabled = String(process.env.COINS_SYNC_ENABLED || 'true').toLowerCase() !== 'false'
  if (!enabled) {
    console.log('[coins-sync] disabled by COINS_SYNC_ENABLED=false')
    return
  }

  const intervalMs = Number(process.env.COINS_SYNC_INTERVAL_MS || 60 * 60 * 1000)
  let running = false

  const run = async () => {
    if (running) {
      console.log('[coins-sync] skip: previous run still in progress')
      return
    }
    running = true
    try {
      const result = await syncCoinsOnce()
      if (!result.ok) {
        console.error('[coins-sync] failed:', result.msg || 'unknown')
        return
      }
      console.log('代币同步成功', result.data)
    } catch (e) {
      console.error('代币同步失败:', e?.message || e)
    } finally {
      running = false
    }
  }

  run()
  setInterval(run, intervalMs)
  console.log(`开启代币同步..., 同步间隔${intervalMs}ms`)
}


module.exports = router //导出路由对象
module.exports.startCoinsSyncTask = startCoinsSyncTask  //给路由对象赋值

/*
同步数据库最佳方案 
1.获得上游数据
2.处理上游数据
3.新增uniqueKey
4.处理所有数据
5.批量提交给MongoDB
6.比较uniqueKey,相同就更新,不同就新建

知识点:map的用法,数据筛选条件



*/