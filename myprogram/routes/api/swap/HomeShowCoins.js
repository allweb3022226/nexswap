/**
 * 首页默认展示的 BTC / ETH 币种信息（静态常量）。
 * 不参与数据库查询；估价由前端估算接口完成。
 */
const router = require('express').Router()

const DEFAULT_HOME_FROM = {
  blockchain: '',
  coin: 'btc',
  enabled: true,
  enabledFrom: true,
  enabledTo: true,
  extraIdName: '',
  fixRateEnabled: true,
  fullName: 'Bitcoin',
  localImage: 'https://www.uchange.cc/icons/btc.png',
  name: 'BTC',
  network: 'BTC',
  protocol: '',
  ticker: 'btc',
}

const DEFAULT_HOME_TO = {
  blockchain: '',
  coin: 'eth',
  enabled: true,
  enabledFrom: true,
  enabledTo: true,
  extraIdName: '',
  fixRateEnabled: true,
  fullName: 'Ethereum',
  localImage: 'https://www.uchange.cc/icons/eth.png',
  name: 'ETH',
  network: 'ETH',
  protocol: '',
  ticker: 'eth',
}

router.get('/home/default-coins', function (req, res) {
  return res.status(200).json({
    code: 200,
    msg: 'ok',
    data: {
      from: DEFAULT_HOME_FROM,
      to: DEFAULT_HOME_TO,
    },
  })
})

module.exports = router