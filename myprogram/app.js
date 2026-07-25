const path = require('path');
// 固定从 myprogram 目录读 .env，避免从别的 cwd 启动时白名单为空
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const logger = require('morgan');

const userRouter = require('./routes/api/swap/User')
const getTokenInfoRouter = require('./routes/api/swap/GetTokenInfo')
const getCoinListRouter = require('./routes/api/swap/GetCoinList')
const floatingRateTransactionsRouter = require('./routes/api/swap/FloatingRateTransactions')
const fixedRateTransactionsRouter = require('./routes/api/swap/FixedRateTransactions')
const transactionInfoRouter = require('./routes/api/swap/TransactionInfo')
const getStatusRouter = require('./routes/api/swap/GetStatus')
const validateAddressRouter = require('./routes/api/swap/ValidateAddress')
const homeShowCoinsRouter = require('./routes/api/swap/HomeShowCoins')
const marketRouter = require('./routes/api/market/Market')
const appDownloadRouter = require('./routes/download/appdown')
const {
  authRouter,
  inviteRouter,
  profileRouter,
  performanceRouter,
  commissionRouter,
} = require('./routes/api/user')
const adminRouter = require('./routes/api/admin')

const app = express();

// 信任反向代理（仅信任本机 nginx 的 X-Forwarded-For）
// 这样 express-rate-limit 才能拿到真实客户端 IP；如果未来在 CDN 后面，
// 可改成 1（信任最近一层代理）或具体 CIDR。
app.set('trust proxy', 'loopback');

// 网页跨域白名单（填前端源，不是接口域名）
// 例：CORS_ORIGINS=https://www.agccai.cc,https://dapp.agccai.cc
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

console.log('[cors] allowed origins:', corsOrigins.length ? corsOrigins.join(' | ') : '(empty — all browser origins denied)');

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (corsOrigins.includes(origin)) return callback(null, true);
    console.warn('[cors] blocked origin:', origin);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  // 不限制 allowedHeaders，按预检请求头回显，避免多一个自定义头就失败
  credentials: true,
  optionsSuccessStatus: 204,
}));

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

const apiRouter = express.Router();
apiRouter.use('/', userRouter);
apiRouter.use('/', getTokenInfoRouter);
apiRouter.use('/', getCoinListRouter);
apiRouter.use('/', floatingRateTransactionsRouter);
apiRouter.use('/', fixedRateTransactionsRouter);
apiRouter.use('/', transactionInfoRouter);
apiRouter.use('/', getStatusRouter);
apiRouter.use('/', validateAddressRouter);
apiRouter.use('/', homeShowCoinsRouter);
apiRouter.use('/market', marketRouter);

// 用户 / 分销 / 业绩 / 佣金（见 routes/api/user/、开发文档/commission-system-final.md）
apiRouter.use('/auth', authRouter);
apiRouter.use('/invite', inviteRouter);
apiRouter.use('/user', profileRouter);
apiRouter.use('/user/performance', performanceRouter);
apiRouter.use('/user', commissionRouter);
app.use('/api', apiRouter);

// 管理后台（routes/api/admin/）
app.use('/api/admin', adminRouter);

// 旧 /register?ref= 链接兼容 → 前端首页并保留 ref
function getWebAppBase() {
  return (process.env.APP_WEB_URL || 'http://localhost:5173').replace(/\/$/, '');
}

app.get('/register', function (req, res) {
  const qs = new URLSearchParams(req.query).toString();
  const suffix = qs ? `?${qs}` : '';
  res.redirect(302, `${getWebAppBase()}/swap${suffix}`);
});

//必须在express.static之前，比卖你被静态中间件抢先
app.use('/download',appDownloadRouter);

app.use(express.static(path.join(__dirname, 'public')));



module.exports = app;
