'use strict';

const router = require('express').Router();
const fs = require('fs');
const path = require('path');

const APK_PATH = path.resolve(__dirname, '../../public/download/uchange.apk');

// 下载链接：https://你的域名/app.apk
router.get('/uchange.apk', function (req, res) {
  if (!fs.existsSync(APK_PATH)) {
    return res.status(404).json({
      code: 404,
      msg: '安装包不存在，请将 apk 放到 public/downloads/app.apk',
      data: null,
    });
  }

  return res.download(APK_PATH, 'app.apk');
});

module.exports = router;
