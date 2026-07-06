'use strict';

require('dotenv').config();

/**
 * 调用 Changelly Exchange API v2 的 getCurrenciesFull，获取代币/币种完整列表。
 * 认证方式见：https://docs.changelly.com/development/authentication
 *
 * 在项目根目录 `.env` 中填写变量，或自行导出环境变量：
 *   CHANGELLY_PRIVATE_KEY_HEX — Exchange API 的 RSA「私钥」（非短口令）：
 *     支持十六进制 DER、Base64 DER、PEM（BEGIN … PRIVATE KEY），或 PKCS#1 DER
 *
 * 可选：
 *   CHANGELLY_API_URL — 默认 https://api.changelly.com/v2
 */

const crypto = require('crypto');

const API_URL = process.env.CHANGELLY_API_URL || 'https://api.changelly.com/v2';
const PRIVATE_KEY_HEX = process.env.CHANGELLY_PRIVATE_KEY_HEX;

function decodeKeyBuffer(s) {
  const looksLikeHex = /^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0 && s.length > 0;
  return looksLikeHex ? Buffer.from(s, 'hex') : Buffer.from(s, 'base64');
}

/**
 * Changelly 文档示例为 PKCS#8 DER（hex）。部分控制台导出为 PKCS#1 或 PEM。
 * 若解码后长度过短，多为误填了「API Key / 短口令」或只复制了私钥片段。
 */
function createPrivateKeyFromEnvMaterial(raw) {
  const s = String(raw).trim().replace(/^\uFEFF/, '');

  if (s.includes('BEGIN')) {
    try {
      return crypto.createPrivateKey({ key: s, format: 'pem' });
    } catch (err) {
      throw new Error(`PEM 私钥解析失败: ${err.message}`);
    }
  }

  const der = decodeKeyBuffer(s);
  if (der.length < 80) {
    throw new Error(
      `解码后仅 ${der.length} 字节，不像完整的 RSA 私钥（PKCS#8 DER 通常至少数百字节）。` +
        '请确认粘贴的是 Exchange API 的「私钥」整段（或 PEM 全文），而不是 API Key、验证码或截断的片段。',
    );
  }

  const attempts = [
    () => crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' }),
    () => crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs1' }),
  ];
  let last;
  for (const fn of attempts) {
    try {
      return fn();
    } catch (e) {
      last = e;
    }
  }
  throw new Error(
    `无法按 PKCS#8 或 PKCS#1（DER）解析私钥。请对照官方「Authentication」页导出密钥。最后错误: ${last.message}`,
  );
}

let cachedPrivateKey;
function getPrivateKey() {
  if (!cachedPrivateKey) {
    cachedPrivateKey = createPrivateKeyFromEnvMaterial(PRIVATE_KEY_HEX);
  }
  return cachedPrivateKey;
}

function buildSignedHeaders(bodyString) {
  const privateKey = getPrivateKey();
  const publicKeyDer = crypto.createPublicKey(privateKey).export({
    type: 'pkcs1',
    format: 'der',
  });
  const xApiKey = crypto.createHash('sha256').update(publicKeyDer).digest('base64');
  const xApiSignature = crypto
    .sign('sha256', Buffer.from(bodyString, 'utf8'), privateKey)
    .toString('base64');

  return {
    'Content-Type': 'application/json',
    'X-Api-Key': xApiKey,
    'X-Api-Signature': xApiSignature,
  };
}

async function main() {
  if (!PRIVATE_KEY_HEX) {
    console.error(
      '缺少 CHANGELLY_PRIVATE_KEY_HEX。请在 `.env` 或环境中设置私钥（PKCS#8 DER，十六进制或 Base64）。',
    );
    process.exit(1);
  }

  const message = {
    jsonrpc: '2.0',
    id: `currencies-${Date.now()}`,
    method: 'getCurrenciesFull',
    params: {},
  };
  const body = JSON.stringify(message);

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: buildSignedHeaders(body),
    body,
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    console.error('响应不是合法 JSON:', text.slice(0, 500));
    process.exit(1);
  }

  if (!res.ok) {
    console.error('HTTP', res.status, res.statusText);
  }

  if (data.error) {
    console.error('JSON-RPC 错误:', JSON.stringify(data.error, null, 2));
    process.exit(1);
  }

  const list = data.result;
  if (!Array.isArray(list)) {
    console.error('意外响应:', JSON.stringify(data, null, 2));
    process.exit(1);
  }

  process.stdout.write(JSON.stringify(list, null, 2) + '\n');
  console.error(`已获取 ${list.length} 条记录（输出在 stdout，本行在 stderr）`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
