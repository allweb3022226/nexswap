'use strict'
require('dotenv').config()
//从固定bsc地址给用户转账

const ethers = require('ethers')
const config = require('./config')

const BSC_RPC_URL =  config.BSC_RPC_URL || 'https://bsc-dataseed.binance.org'
const USDT_BSC_CONTRACT = config.USDT_BSC_CONTRACT
const WITHDRAW_WALLET_PRIVATE_KEY  = config.WITHDRAW_WALLET_PRIVATE_KEY 


const ERC20_ABI = [
    'function transfer(address to, uint256 amount) returns (bool)',
    'function decimals() view returns (uint8)',
    'function balanceOf(address account) view returns (uint256)',
  ]


async function withdraw(amount,address){
    //1.参数校验
    if(!BSC_RPC_URL){ throw new Error('未配置')}
    if(!USDT_BSC_CONTRACT){ throw new Error('未配置')}
    if(!WITHDRAW_WALLET_PRIVATE_KEY){ throw new Error('未配置')}
    const amountNum = Number(amount)
    if(!Number.isFinite(amountNum) || amountNum <= 0){
        throw new Error('转账金额无效')
    }
    if(!ethers.isAddress(address)){
        throw new Error("地址错误")
    }
    
    //2.连接BSC+创建钱包对象
    const provider =  new ethers.JsonRpcProvider(BSC_RPC_URL)
    const wallet = new ethers.Wallet(WITHDRAW_WALLET_PRIVATE_KEY, provider)

    //3.创建usdt合约实例
    const usdt = new ethers.Contract(USDT_BSC_CONTRACT, ERC20_ABI, wallet)

    //4.把可读数字转为链上最小单位wei
    const value = ethers.parseUnits(String(amountNum), 18)

    //5. 检查钱包余额是否足够
    const balance =  await usdt.balanceOf(wallet.address)
    if(balance < value){ throw new Error("余额不够")}

    //6.发起转账
    const tx = await usdt.transfer(address, value)

    //7. 等待链上确认
    const receipt = await tx.wait(1)
    return {
        txHash: receipt.hash,
        to: address,
        amount: amountNum
    }

}

module.exports = { withdraw}
