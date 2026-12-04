'use strict';

const { call } = require('./coreClient');
const { getCurrenciesFull, getPairs } = require('./currenciesApi');
const { getExchangeAmount } = require('./estimateApi');
const { createTransaction } = require('./transactionApi');
const { getTransactions, getStatus } = require('./transactionInfoApi');
const { validateAddress } = require('./addressApi');

module.exports = {
  call,
  getCurrenciesFull,
  getPairs,
  getExchangeAmount,
  createTransaction,
  getTransactions,
  getStatus,
  validateAddress
};
