export const COINS = [
  { sym: 'BTC', name: 'Bitcoin', icon: '₿', bg: '#FAC775', tx: '#412402', ticker: 'btc', network: 'BTC' },
  { sym: 'ETH', name: 'Ethereum', icon: 'Ξ', bg: '#9FE1CB', tx: '#085041', ticker: 'eth', network: 'ERC20' },
  { sym: 'USDT', name: 'Tether', icon: '₮', bg: '#C0DD97', tx: '#27500A', ticker: 'usdterc20', network: 'BEP20' },
  { sym: 'BNB', name: 'BNB', icon: 'B', bg: '#FAC775', tx: '#412402', ticker: 'bnb', network: 'BEP20' },
  { sym: 'SOL', name: 'Solana', icon: '◎', bg: '#CECBF6', tx: '#26215C', ticker: 'sol', network: 'SOL' },
  { sym: 'XRP', name: 'XRP', icon: 'X', bg: '#B5D4F4', tx: '#042C53', ticker: 'xrp', network: 'XRP' },
  { sym: 'USDC', name: 'USD Coin', icon: '$', bg: '#B5D4F4', tx: '#042C53', ticker: 'usdcerc20', network: 'ERC20' },
  { sym: 'ADA', name: 'Cardano', icon: '₳', bg: '#F4C0D1', tx: '#4B1528', ticker: 'ada', network: 'ADA' },
  { sym: 'DOGE', name: 'Dogecoin', icon: 'D', bg: '#FAC775', tx: '#412402', ticker: 'doge', network: 'DOGE' },
  { sym: 'TRX', name: 'TRON', icon: 'T', bg: '#F5C4B3', tx: '#4A1B0C', ticker: 'trx', network: 'TRC20' },
  { sym: 'MATIC', name: 'Polygon', icon: 'P', bg: '#CECBF6', tx: '#26215C', ticker: 'matic', network: 'POLYGON' },
  { sym: 'DOT', name: 'Polkadot', icon: '●', bg: '#F4C0D1', tx: '#4B1528', ticker: 'dot', network: 'DOT' },
  { sym: 'LTC', name: 'Litecoin', icon: 'L', bg: '#D3D1C7', tx: '#2C2C2A', ticker: 'ltc', network: 'LTC' },
  { sym: 'AVAX', name: 'Avalanche', icon: 'A', bg: '#F5C4B3', tx: '#4A1B0C', ticker: 'avax', network: 'AVAX' },
]

export function getCoin(sym) {
  return (
    COINS.find((c) => c.sym.toUpperCase() === sym.toUpperCase()) || {
      sym,
      name: sym,
      icon: sym[0],
      bg: '#D3D1C7',
      tx: '#2C2C2A',
      ticker: sym.toLowerCase(),
      network: sym.toUpperCase(),
    }
  )
}
