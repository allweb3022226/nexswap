'use strict';

const { call } = require('./coreClient');
const { getCurrenciesFull, getPairs } = require('./currenciesApi');
const { getExchangeAmount, getFixRateForAmount, getFixRate } = require('./estimateApi');
const { createTransaction, createFixTransaction } = require('./transactionApi');
const { getTransactions, getStatus } = require('./transactionInfoApi');
const { validateAddress } = require('./addressApi');

module.exports = {
  call,
  getCurrenciesFull,
  getPairs,
  getExchangeAmount,
  getFixRateForAmount,
  getFixRate,
  createTransaction,
  createFixTransaction,
  getTransactions,
  getStatus,
  validateAddress
};
