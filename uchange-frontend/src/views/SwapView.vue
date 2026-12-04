<template>
  <div class="page">
    <div class="header">
      <div class="logo-row">
        <img src="/logo.svg?v=3" alt="Uchange" class="logo-image" />
        <span class="logo-text">Uchange</span>
      </div>
      <div class="header-actions">
        <div class="lang-switch" @click="toggleLangDropdown">
          <div v-if="langOpen" class="lang-overlay" @click.stop="langOpen = false"></div>
          <svg class="lang-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <circle cx="12" cy="12" r="10" stroke-width="2"/>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
          <span class="lang-text">{{ currentLangShort }}</span>
          <span class="lang-arrow" :class="{ 'is-open': langOpen }">▾</span>

          <div v-if="langOpen" class="lang-dropdown">
            <div
              v-for="loc in supportLocales"
              :key="loc.code"
              class="lang-item"
              :class="{ 'is-active': loc.code === $i18n.locale }"
              @click.stop="changeLocale(loc.code)"
            >{{ loc.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <PrivacyDashboard />

    <div class="swap-panel">
      <div class="token-block token-block-top">
        <div class="label-row">
          <div class="side-label">{{ $t('swap.youPay') }}</div>
          <span
            v-if="fromCoin.network && fromCoin.network.trim() && fromCoin.network.trim() !== '-'"
            class="chip-network net-badge"
            :class="`net-${(fromCoin.network || '').toLowerCase()}`"
          >{{ fromCoin.network }}</span>
        </div>
        <div class="token-row">
          <div class="token-chip" @click="openPicker('from')">
            <div class="coin-av" :style="{ background: fromCoin.image ? 'transparent' : fromCoin.bg, color: fromCoin.tx }">
              <img
                v-if="fromCoin.image"
                :src="fromCoin.image"
                :alt="fromCoin.sym"
                class="coin-logo"
                loading="lazy"
                @error="onCoinImageError(fromCoin)"
              />
              <span v-else class="av-text">{{ fromCoin.icon }}</span>
            </div>
            <div class="chip-meta">
              <div class="chip-main">
                <span class="chip-name">{{ fromCoin.sym }}</span>
                <span class="chip-arrow">▾</span>
              </div>
            </div>
          </div>
          <span v-if="estimating && estimateInputSide === 'to'" class="estimating-text">{{ $t('swap.calculating') }}</span>
          <input
            v-else
            class="amount-input"
            inputmode="decimal"
            v-model="fromAmount"
            placeholder="0"
            @input="onFromInput"
          />
        </div>
        <span
          class="usd-hint"
          :class="{ 'usd-hint--empty': !fromHint }"
        >{{ fromHint || '\u200b' }}</span>
        <button type="button" class="embedded-flip embedded-flip-bottom" @click="flipCoins">
          <span class="flip-icon">⇅</span>
        </button>
      </div>

      <div class="token-block token-block-bottom">
        <div class="label-row">
          <div class="side-label">{{ $t('swap.youReceive') }}</div>
          <span
            v-if="toCoin.network && toCoin.network.trim() && toCoin.network.trim() !== '-'"
            class="chip-network net-badge"
            :class="`net-${(toCoin.network || '').toLowerCase()}`"
          >{{ toCoin.network }}</span>
        </div>
        <div class="token-row">
          <div class="token-chip" @click="openPicker('to')">
            <div class="coin-av" :style="{ background: toCoin.image ? 'transparent' : toCoin.bg, color: toCoin.tx }">
              <img
                v-if="toCoin.image"
                :src="toCoin.image"
                :alt="toCoin.sym"
                class="coin-logo"
                loading="lazy"
                @error="onCoinImageError(toCoin)"
              />
              <span v-else class="av-text">{{ toCoin.icon }}</span>
            </div>
            <div class="chip-meta">
              <div class="chip-main">
                <span class="chip-name">{{ toCoin.sym }}</span>
                <span class="chip-arrow">▾</span>
              </div>
            </div>
          </div>
          <div class="receive-amount-wrap">
            <span v-if="estimating && estimateInputSide === 'from'" class="estimating-text">{{ $t('swap.calculating') }}</span>
            <input
              v-else
              class="receive-input"
              inputmode="decimal"
              v-model="toAmount"
              placeholder="0"
              readonly
            />
          </div>
        </div>
        <span
          class="usd-hint"
          :class="{ 'usd-hint--empty': !toHint }"
        >{{ toHint || '\u200b' }}</span>
      </div>

      <div class="rate-row">
        <div class="stack-item stack-item--full">
          <span class="stack-label">{{ $t('swap.estimatedRate') }}</span>
          <span class="stack-val">{{ displayRate }}</span>
        </div>
      </div>
    </div>

    <div class="section-card">
      <span class="section-label">{{ $t('swap.recipientAddress', { sym: toCoin.sym }) }}</span>
      <div class="addr-row">
        <input
          ref="toAddressInput"
          class="addr-input"
          v-model="toAddress"
          :placeholder="$t('swap.enterAddress', { sym: toCoin.sym })"
          @input="validateAddress"
        />
        <button type="button" class="paste-btn" @click="pasteAddress('toAddress')">
          <span class="paste-text">{{ $t('common.paste') }}</span>
        </button>
      </div>
      <div
        v-if="toCoin.extraIdName && toCoin.extraIdName.trim()"
        class="addr-row"
      >
        <input
          class="addr-input"
          v-model="toDestinationTag"
          :placeholder="$t('swap.enterExtraId', { name: toCoin.extraIdName })"
          @input="validateAddress"
        />
      </div>
      <span v-if="addrError" class="addr-error">{{ addrError }}</span>
    </div>



    <button type="button" class="cta-btn" :class="{ 'cta-disabled': !canExchange }" @click="doExchange">
      <span class="cta-text">{{ ctaLabel }}</span>
    </button>

    <TokenPickerModal
      :open="pickerOpen"
      :coins="filteredCoins"
      v-model:searchQuery="searchQuery"
      @close="closePicker"
      @select="selectCoin"
      @search-input="onPickerSearchInput"
      @list-scroll="onPickerListScroll"
      @image-error="onCoinImageError"
    />
  </div>
</template>

<script>
import { showLoadingToast, closeToast, showToast } from 'vant'
import {
  getFloatRateEstimate,
  getSimpleMarket,
  getFromOptions,
  getInitToOptions,
  getDefaultHomeCoins,
  checkPairs,
  searchCoins,
  validateAddressByCurrency,
  createFloatOrder,
} from '@/utils/api.js'
import { saveOrder } from '@/utils/storage.js'
import { fmtUsd, fmtAmount } from '@/utils/format.js'
import { resolveTokenIconUrl } from '@/utils/tokenIcon.js'
import { SUPPORT_LOCALES, setLocale } from '@/locales'
import PrivacyDashboard from '@/components/PrivacyDashboard.vue'
import TokenPickerModal from '@/components/TokenPickerModal.vue'

const EMPTY_COIN = {
  sym: '',
  name: '',
  icon: '',
  image: '',
  bg: '#D3D1C7',
  tx: '#2C2C2A',
  ticker: '',
  blockchain: '',
  network: '',
  extraIdName: '',
  pairKey: '',
}

function buildPairKey(coin, network) {
  const c = String(coin || '').toUpperCase()
  const n = String(network || '').toUpperCase()
  return n ? `${c}_${n}` : c
}

export default {
  name: 'SwapView',
  components: { PrivacyDashboard, TokenPickerModal },
  data() {
    return {
      fromCoin: { ...EMPTY_COIN },
      toCoin: { ...EMPTY_COIN },
      coins: [],
      toOptions: [],
      fromAmount: '0.1',
      toAmount: '',
      toAddress: '',
      toDestinationTag: '',
      addrError: '',
      estimating: false,
      currentRate: '—',
      estimateMeta: null,
      latestMin: '',
      latestMax: '',
      latestToMin: '',
      latestToMax: '',
      lastUpdated: '',
      prices: {},
      searchQuery: '',
      searchTimer: null,
      searchReqSeq: 0,
      searchCoinsResult: null,
      searchLimit: 50,
      searchOffset: 0,
      searchHasMore: false,
      searchLoadingMore: false,
      pickerLimit: 50,
      fromOffset: 0,
      fromHasMore: false,
      fromLoadingMore: false,
      toOffset: 0,
      toHasMore: false,
      toLoadingMore: false,
      pickerTarget: 'from',
      pickerOpen: false,
      estimateTimer: null,
      validateAddrTimer: null,
      validateAddrReqSeq: 0,
      estimateReqSeq: 0,
      rateTimer: null,
      estimateInputSide: 'from',
      langOpen: false,
      supportLocales: SUPPORT_LOCALES,
    }
  },
  computed: {
    currentLangShort() {
      const code = this.$i18n.locale
      const found = SUPPORT_LOCALES.find((l) => l.code === code)
      return found ? found.short : code
    },
    filteredCoins() {
      const q = this.searchQuery.toLowerCase()
      if (q && this.searchCoinsResult !== null) return this.searchCoinsResult
      const source =
        this.pickerTarget === 'to' && this.toOptions.length
            ? this.toOptions
            : this.coins
      return source.filter((c) => {
        const coinName = c.name?.toLowerCase?.() || ''
        const symbol = c.sym?.toLowerCase?.() || ''
        const network = c.network?.toLowerCase?.() || ''
        return coinName.includes(q) || symbol.includes(q) || network.includes(q)
      })
    },
    fromUsd() {
      const v = parseFloat(this.fromAmount)
      const p = this.prices[this.fromCoin.sym]?.usd
      if (!v || !p) return ''
      return '≈ ' + fmtUsd(v * p)
    },
    fromHint() {
      const v = parseFloat(this.fromAmount)
      const minRaw = this.latestMin || this.estimateMeta?.min
      const maxRaw = this.latestMax || this.estimateMeta?.max
      const min = Number(minRaw)
      const max = Number(maxRaw)

      if (Number.isFinite(v) && v > 0 && Number.isFinite(min) && v < min) {
        return `MIN:${minRaw}`
      }
      if (Number.isFinite(v) && v > 0 && Number.isFinite(max) && v > max) {
        return `MAX:${maxRaw}`
      }
      return ''
    },
    toUsd() {
      const v = parseFloat(this.toAmount)
      const p = this.prices[this.toCoin.sym]?.usd
      if (!v || !p) return '≈ $0.00'
      return '≈ ' + fmtUsd(v * p)
    },
    toHint() {
      const v = parseFloat(this.toAmount)
      const min = Number(this.latestToMin)
      const max = Number(this.latestToMax)
      if (Number.isFinite(v) && v > 0 && Number.isFinite(min) && v < min) {
        return `MIN:${this.latestToMin}`
      }
      if (Number.isFinite(v) && v > 0 && Number.isFinite(max) && v > max) {
        return `MAX:${this.latestToMax}`
      }
      return ''
    },
    displayRate() {
      const meta = this.estimateMeta
      if (!meta) return '—'

      const rateNum = Number(meta.rate)
      if (Number.isFinite(rateNum) && rateNum > 0) {
        const rateStr = this.formatDecimal(meta.rate, 8)
        return `1 ${this.fromCoin.sym} = ${rateStr} ${this.toCoin.sym}`
      }

      const amountFrom = this.formatCompactAmount(meta.amountFrom || this.fromAmount)
      let amountToRaw = meta.amountTo
      if (!amountToRaw && meta.rate && parseFloat(amountFrom) > 0) {
        amountToRaw = String(parseFloat(meta.rate) * parseFloat(amountFrom))
      }
      const amountTo = this.formatDecimal(amountToRaw, 6)
      if (!amountFrom || amountTo === '—') return '—'
      return `${amountFrom} ${this.fromCoin.sym} = ${amountTo} ${this.toCoin.sym}`
    },
    displayNetworkFee() {
      const m = this.estimateMeta
      if (!m) return '—'
      const fee = m.networkFee ?? m.network_fee ?? m.withdrawFee ?? m.withdraw_fee
      if (fee === undefined || fee === null || fee === '') return '—'
      return String(fee)
    },
    canExchange() {
      return (
        parseFloat(this.fromAmount) > 0 &&
        this.toAddress.length > 10 &&
        !this.addrError &&
        !this.estimating
      )
    },
    ctaLabel() {
      if (!this.fromAmount || parseFloat(this.fromAmount) <= 0) return this.$t('swap.cta.exchange')
      if (!this.toAddress) return this.$t('swap.cta.enterRecipient')
      if (this.addrError) return this.$t('swap.cta.invalidAddress')
      return this.$t('swap.cta.exchangeReady')
    },
  },
  async mounted() {
    await this.bootstrapHomeSwapOnMount()
    this.rateTimer = setInterval(() => this.fetchPrices(), 30000)
  },
  beforeUnmount() {
    clearInterval(this.rateTimer)
    clearTimeout(this.estimateTimer)
    clearTimeout(this.searchTimer)
    clearTimeout(this.validateAddrTimer)
  },
  methods: {
    toggleLangDropdown() {
      this.langOpen = !this.langOpen
    },
    changeLocale(code) {
      setLocale(code)
      this.langOpen = false
    },
    fmtUsd,
    fmtAmount,

    formatDecimal(value, digits = 6) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '—'
      return n.toFixed(digits)
    },

    formatCompactAmount(value) {
      const n = Number(value)
      if (!Number.isFinite(n) || n <= 0) return ''
      return String(n)
    },

    /** 统一估算接口字段（camelCase / snake_case），便于展示 rate、networkFee、amountTo */
    normalizeEstimateRes(raw) {
      if (!raw || typeof raw !== 'object') return {}
      const out = { ...raw }
      const pick = (...keys) => {
        for (const k of keys) {
          const v = out[k]
          if (v !== undefined && v !== null && v !== '') return v
        }
        return undefined
      }
      const amountFrom = pick('amountFrom', 'amount_from', 'amountExpectedFrom')
      const amountTo = pick('amountTo', 'amount_to', 'amountExpectedTo')
      const rate = pick('rate', 'exchangeRate', 'exchange_rate')
      const networkFee = pick('networkFee', 'network_fee', 'withdrawFee', 'withdraw_fee')
      const result = pick('result', 'fixed_rate', 'fixedRate')
      return {
        ...out,
        ...(amountFrom !== undefined ? { amountFrom } : {}),
        ...(amountTo !== undefined ? { amountTo } : {}),
        ...(rate !== undefined ? { rate } : {}),
        ...(networkFee !== undefined ? { networkFee } : {}),
        ...(result !== undefined ? { result } : {}),
      }
    },

    syncDestinationTagVisibility() {
      if (!(this.toCoin.extraIdName && this.toCoin.extraIdName.trim())) {
        this.toDestinationTag = ''
      }
    },

    onCoinImageError(coin) {
      if (!coin) return
      coin.image = ''
    },

    deriveTheme(sym) {
      const themes = [
        { bg: '#FAC775', tx: '#412402' },
        { bg: '#9FE1CB', tx: '#085041' },
        { bg: '#C0DD97', tx: '#27500A' },
        { bg: '#CECBF6', tx: '#26215C' },
        { bg: '#B5D4F4', tx: '#042C53' },
        { bg: '#F4C0D1', tx: '#4B1528' },
        { bg: '#F5C4B3', tx: '#4A1B0C' },
        { bg: '#D3D1C7', tx: '#2C2C2A' },
      ]
      const seed = (sym || '')
        .split('')
        .reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
      return themes[seed % themes.length]
    },

    toDisplayCoin(raw) {
      const coin = String(raw?.coin || raw?.name || raw?.ticker || '').toUpperCase()
      const network = String(raw?.network || raw?.protocol || raw?.blockchain || '').toUpperCase()
      const ticker = String(raw?.ticker || raw?.coin || raw?.name || '').toUpperCase()
      if (!coin) return null
      const theme = this.deriveTheme(coin)
      return {
        sym: coin,
        name: raw?.coin || raw?.name || raw?.fullName || coin,
        fullName: raw?.fullName || raw?.name || coin,
        icon: coin[0],
        image: resolveTokenIconUrl(raw?.localImage),
        bg: theme.bg,
        tx: theme.tx,
        ticker: String(raw?.ticker || `${coin}${network}`).toLowerCase(),
        blockchain: raw?.blockchain || network || coin,
        network: network || raw?.protocol || raw?.blockchain || coin,
        coinRaw: String(raw?.coin || raw?.name || raw?.ticker || '').trim(),
        networkRaw: String(raw?.network || raw?.protocol || raw?.blockchain || '').trim(),
        extraIdName: String(raw?.extraIdName || '').trim(),
        pairKey: buildPairKey(coin, network || coin),
      }
    },

    mergeUniqueCoins(target, incoming) {
      const merged = [...target, ...incoming]
      return merged.filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)
    },

    /**
     * @param {{ skipDefaultSelection?: boolean }} opts
     * skipDefaultSelection：为 true 时只填充 coins，不猜默认币对（用于首页接口已返回 BTC/ETH）
     */
    async loadFromOptions(opts = {}) {
      const skipDefaultSelection = opts.skipDefaultSelection === true
      try {
        const data = await getFromOptions({
          limit: this.pickerLimit,
          offset: 0,
        })
        const nextCoins = data
          .map((item) => this.toDisplayCoin(item))
          .filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)

        if (!nextCoins.length) return

        this.coins = nextCoins
        this.fromOffset = data.length
        this.fromHasMore = data.length >= this.pickerLimit
        if (!skipDefaultSelection) {
          this.fromCoin = nextCoins.find((c) => c.sym === 'BTC') || nextCoins[0]
          this.toCoin =
            nextCoins.find((c) => c.sym === 'ETH') ||
            nextCoins.find((c) => c.pairKey !== this.fromCoin.pairKey) ||
            nextCoins[0]
          this.syncDestinationTagVisibility()
          this.clearLatestLimits()
        }
      } catch (e) {
        console.warn('Load from-options failed', e)
      }
    },

    /** 进 /swap：拉静态默认 BTC/ETH + from 列表 + to 列表，再由前端估价 */
    async bootstrapHomeSwapOnMount() {
      let defaultData = null
      try {
        defaultData = await getDefaultHomeCoins()
      } catch (e) {
        console.warn('getDefaultHomeCoins failed', e)
      }

      const hasStatic = Boolean(defaultData?.from && defaultData?.to)
      await this.loadFromOptions({ skipDefaultSelection: hasStatic })

      if (hasStatic) {
        const fromC = this.toDisplayCoin(defaultData.from)
        const toC = this.toDisplayCoin(defaultData.to)
        if (fromC && toC) {
          this.fromCoin = fromC
          this.toCoin = toC
          this.coins = this.mergeUniqueCoins(this.coins, [fromC, toC])
          this.syncDestinationTagVisibility()
          this.clearLatestLimits()
        }
      }

      this.fromAmount = '0.1'

      await this.loadToOptions()
      if (hasStatic && defaultData?.to) {
        const toC = this.toDisplayCoin(defaultData.to)
        if (toC) {
          this.toOptions = this.mergeUniqueCoins(this.toOptions || [], [toC])
          this.toCoin = toC
          this.syncDestinationTagVisibility()
        }
      }

      this.fetchPrices()
      await this.fetchEstimate()
    },

    getFallbackToOptions() {
      return this.coins.filter((c) => c.pairKey !== this.fromCoin.pairKey)
    },

    async loadToOptions() {
      try {
        const data = await getInitToOptions({
          limit: this.pickerLimit,
          offset: 0,
        })
        const nextCoins = data
          .map((item) => this.toDisplayCoin(item))
          .filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)
          .filter((item) => item.pairKey !== this.fromCoin.pairKey)
        this.toOptions = nextCoins.length ? nextCoins : this.getFallbackToOptions()
        this.toOffset = data.length
        this.toHasMore = data.length >= this.pickerLimit
      } catch (e) {
        console.warn('Load init to-options failed', e)
        this.toOptions = this.getFallbackToOptions()
        this.toHasMore = false
      }
      if (!this.toOptions.length) return
      if (!this.toOptions.some((c) => c.pairKey === this.toCoin.pairKey)) {
        this.toCoin = this.toOptions[0]
        this.syncDestinationTagVisibility()
      }
    },

    async loadMoreFromOptions() {
      if (this.fromLoadingMore || !this.fromHasMore) return
      this.fromLoadingMore = true
      try {
        const data = await getFromOptions({
          limit: this.pickerLimit,
          offset: this.fromOffset,
        })
        const nextCoins = data
          .map((item) => this.toDisplayCoin(item))
          .filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)
        this.coins = this.mergeUniqueCoins(this.coins, nextCoins)
        this.fromOffset += data.length
        this.fromHasMore = data.length >= this.pickerLimit
      } catch {
        this.fromHasMore = false
      } finally {
        this.fromLoadingMore = false
      }
    },

    async loadMoreToOptions() {
      if (this.toLoadingMore || !this.toHasMore) return
      this.toLoadingMore = true
      try {
        const data = await getInitToOptions({
          limit: this.pickerLimit,
          offset: this.toOffset,
        })
        const nextCoins = data
          .map((item) => this.toDisplayCoin(item))
          .filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)
          .filter((item) => item.pairKey !== this.fromCoin.pairKey)
        this.toOptions = this.mergeUniqueCoins(this.toOptions, nextCoins)
        this.toOffset += data.length
        this.toHasMore = data.length >= this.pickerLimit
      } catch {
        this.toHasMore = false
      } finally {
        this.toLoadingMore = false
      }
    },

    async fetchPrices() {
      try {
        const { list } = await getSimpleMarket()
        const next = {}
        for (const row of list) {
          const sym = String(row.symbol || '').toUpperCase()
          if (!sym) continue
          next[sym] = {
            usd: Number(row.priceUsd) || 0,
            change24h: Number(row.change24h) || 0,
          }
        }
        this.prices = next
        const now = new Date()
        this.lastUpdated = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`
        this.updateRate()
      } catch (e) {
        console.warn('Price fetch failed', e)
      }
    },

    updateRate() {
      const fp = this.prices[this.fromCoin.sym]?.usd
      const tp = this.prices[this.toCoin.sym]?.usd
      if (fp && tp) {
        this.currentRate = (fp / tp).toFixed(4)
      }
    },

    onFromInput() {
      clearTimeout(this.toEstimateTimer)
      clearTimeout(this.estimateTimer)
      this.estimateInputSide = 'from'
      const v = parseFloat(this.fromAmount)
      if (!v || v <= 0) {
        this.toAmount = ''
        this.estimateMeta = null
        return
      }
      this.estimateTimer = setTimeout(() => this.fetchEstimate(), 600)
    },

    onPickerSearchInput() {
      clearTimeout(this.searchTimer)
      const keyword = this.searchQuery.trim()
      if (!keyword) {
        this.searchCoinsResult = null
        this.searchOffset = 0
        this.searchHasMore = false
        this.searchLoadingMore = false
        return
      }
      this.searchTimer = setTimeout(() => this.fetchSearchCoins(keyword, false), 300)
    },

    async fetchSearchCoins(keyword, append = false) {
      const reqSeq = ++this.searchReqSeq
      const direction = this.pickerTarget === 'to' ? 'to' : 'from'
      const offset = append ? this.searchOffset : 0
      if (append) this.searchLoadingMore = true
      try {
        const list = await searchCoins({
          keyword,
          direction,
          limit: this.searchLimit,
          offset,
        })
        if (reqSeq !== this.searchReqSeq) return
        if (this.searchQuery.trim() !== keyword) return

        const mapped = list
          .map((item) => this.toDisplayCoin(item))
          .filter((item, idx, arr) => item && arr.findIndex((x) => x.pairKey === item.pairKey) === idx)

        this.searchCoinsResult = append ? [...(this.searchCoinsResult || []), ...mapped] : mapped
        this.searchOffset = (append ? this.searchOffset : 0) + mapped.length
        this.searchHasMore = mapped.length >= this.searchLimit
      } catch {
        if (reqSeq !== this.searchReqSeq) return
        if (!append) this.searchCoinsResult = []
        this.searchHasMore = false
      } finally {
        if (append) this.searchLoadingMore = false
      }
    },

    onPickerListScroll(event) {
      const el = event?.target
      if (!el) return
      const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24
      if (!nearBottom) return
      const keyword = this.searchQuery.trim()
      if (keyword) {
        if (!this.searchHasMore || this.searchLoadingMore) return
        this.fetchSearchCoins(keyword, true)
        return
      }
      if (this.pickerTarget === 'to') {
        this.loadMoreToOptions()
      } else {
        this.loadMoreFromOptions()
      }
    },

    clearLatestLimits() {
      this.latestMin = ''
      this.latestMax = ''
      this.latestToMin = ''
      this.latestToMax = ''
    },

    applyLimitsFromError(err) {
      const minFrom = err?.limitInfo?.minFrom || err?.upstreamData?.limits?.min?.from
      const maxFrom = err?.limitInfo?.maxFrom || err?.upstreamData?.limits?.max?.from
      const minTo = err?.limitInfo?.minTo || err?.upstreamData?.limits?.min?.to
      const maxTo = err?.limitInfo?.maxTo || err?.upstreamData?.limits?.max?.to
      if (minFrom !== undefined && minFrom !== null) this.latestMin = String(minFrom)
      if (maxFrom !== undefined && maxFrom !== null) this.latestMax = String(maxFrom)
      if (minTo !== undefined && minTo !== null) this.latestToMin = String(minTo)
      if (maxTo !== undefined && maxTo !== null) this.latestToMax = String(maxTo)
    },

    applyLimitsFromEstimate(res) {
      const minFrom = res?.min ?? res?.minFrom ?? res?.min_from
      const maxFrom = res?.max ?? res?.maxFrom ?? res?.max_from
      const minTo = res?.minTo ?? res?.min_to
      const maxTo = res?.maxTo ?? res?.max_to
      if (minFrom !== undefined && minFrom !== null) this.latestMin = String(minFrom)
      if (maxFrom !== undefined && maxFrom !== null) this.latestMax = String(maxFrom)
      if (minTo !== undefined && minTo !== null) this.latestToMin = String(minTo)
      if (maxTo !== undefined && maxTo !== null) this.latestToMax = String(maxTo)
    },

    async fetchEstimate() {
      const v = parseFloat(this.fromAmount)
      if (!v) return
      const reqSeq = ++this.estimateReqSeq
      this.estimating = true
      try {
        const params = {
          from: String(this.fromCoin.ticker || this.fromCoin.sym || '').toLowerCase(),
          to: String(this.toCoin.ticker || this.toCoin.sym || '').toLowerCase(),
          amountFrom: String(v),
        }
        const res = await getFloatRateEstimate(params)
        if (reqSeq !== this.estimateReqSeq) return
        const norm = this.normalizeEstimateRes(res)
        this.estimateMeta = norm
        this.applyLimitsFromEstimate(norm)
        this.toAmount = fmtAmount(norm.amountTo ?? res.amountTo ?? '')
      } catch (e) {
        if (reqSeq !== this.estimateReqSeq) return
        this.estimateMeta = null
        this.applyLimitsFromError(e)
        // Keep latest min/max so out-of-range hint still works even if current estimate call failed.
        const fp = this.prices[this.fromCoin.sym]?.usd
        const tp = this.prices[this.toCoin.sym]?.usd
        if (fp && tp) {
          this.toAmount = fmtAmount(v * (fp / tp) * 0.995)
        }
      } finally {
        if (reqSeq === this.estimateReqSeq) this.estimating = false
      }
    },

    flipCoins() {
      ;[this.fromCoin, this.toCoin] = [this.toCoin, this.fromCoin]
      this.clearLatestLimits()
      this.fromAmount = ''
      this.toAmount = ''
      this.addrError = ''
      this.updateRate()
    },

    async openPicker(target) {
      this.pickerTarget = target
      this.searchQuery = ''
      this.searchCoinsResult = null
      this.searchOffset = 0
      this.searchHasMore = false
      this.searchLoadingMore = false
      this.pickerOpen = true
      if (target === 'to') {
        await this.loadToOptions()
      } else if (!this.coins.length) {
        await this.loadFromOptions()
      }
    },
    closePicker() {
      clearTimeout(this.searchTimer)
      this.pickerOpen = false
      this.searchCoinsResult = null
      this.searchOffset = 0
      this.searchHasMore = false
      this.searchLoadingMore = false
    },

    async selectCoin(coin) {
      const prevFrom = this.fromCoin
      const prevTo = this.toCoin

      if (this.pickerTarget === 'from') {
        if (this.toCoin.pairKey === coin.pairKey) {
          showToast({ message: this.$t('swap.fromToSame'), position: 'bottom' })
          return
        }
      } else {
        if (this.fromCoin.pairKey === coin.pairKey) {
          showToast({ message: this.$t('swap.fromToSame'), position: 'bottom' })
          return
        }
      }

      // 先关闭弹窗，避免等待异步请求导致体感卡顿
      this.closePicker()

      if (this.pickerTarget === 'from') {
        this.fromCoin = coin
      } else {
        this.toCoin = coin
        this.syncDestinationTagVisibility()
      }

      const pairExists = await this.checkCurrentPairExists()
      if (!pairExists) {
        if (this.pickerTarget === 'to') {
          this.fromAmount = ''
        } else {
          this.toAmount = ''
        }
        this.estimateMeta = null
        this.clearLatestLimits()
        return
      }

      this.clearLatestLimits()
      if (this.pickerTarget === 'from') this.loadToOptions()
      this.updateRate()

      const toVal = parseFloat(this.toAmount)
      const fromVal = parseFloat(this.fromAmount)
      if (this.pickerTarget === 'to') {
        // 切换 to 币：优先以 from 输入值重算
        if (Number.isFinite(fromVal) && fromVal > 0) {
          this.estimateInputSide = 'from'
          this.fetchEstimate()
        } else if (Number.isFinite(toVal) && toVal > 0) {
          this.estimateInputSide = 'to'
          this.fetchFixedEstimateByTo()
        }
      } else {
        // 切换 from 币：优先以 to 输入值反推
        if (Number.isFinite(toVal) && toVal > 0) {
          this.estimateInputSide = 'to'
          this.fetchFixedEstimateByTo()
        } else if (Number.isFinite(fromVal) && fromVal > 0) {
          this.estimateInputSide = 'from'
          this.fetchEstimate()
        }
      }
    },

    async checkCurrentPairExists() {
      try {
        const list = await checkPairs({
          from: this.fromCoin?.ticker,
          to: this.toCoin?.ticker,
        })
        const hasPair = Array.isArray(list) && list.length > 0
        if (!hasPair) {
          showToast({
            message: this.$t('swap.pairNotExist'),
            position: 'bottom',
          })
        }
        return hasPair
      } catch (e) {
        showToast({
          message: e?.msg || e?.message || this.$t('swap.pairCheckFailed'),
          position: 'bottom',
        })
        return false
      }
    },

    validateAddress() {
      clearTimeout(this.validateAddrTimer)
      this.addrError = ''
      const addr = this.toAddress.trim()
      if (!addr) return

      this.validateAddrTimer = setTimeout(() => {
        this.validateAddressNow()
      }, 300)
    },

    async validateAddressNow() {
      const reqSeq = ++this.validateAddrReqSeq
      const address = this.toAddress.trim()
      if (!address) {
        this.addrError = ''
        return
      }
      try {
        const res = await validateAddressByCurrency({
          currency: this.toCoin?.ticker,
          address,
          extraId: this.toDestinationTag?.trim() || undefined,
        })
        if (reqSeq !== this.validateAddrReqSeq) return
        if (res?.result === false) {
          this.addrError = this.$t('swap.addressError')
          return
        }
        this.addrError = ''
      } catch (e) {
        if (reqSeq !== this.validateAddrReqSeq) return
        this.addrError = e?.msg || e?.message || this.$t('swap.invalidAddress')
      }
    },

    async pasteAddress() {
      try {
        const text = await navigator.clipboard.readText()
        this.toAddress = text
        this.validateAddress()
      } catch {
        showToast({ message: this.$t('common.clipboardUnavailable'), position: 'bottom' })
      }
    },

    async doExchange() {
      if (!this.canExchange) {
        if (this.estimating) return
        if (!(parseFloat(this.fromAmount) > 0)) {
          showToast({ message: this.$t('swap.cta.exchange'), position: 'bottom' })
          return
        }
        if (this.addrError) {
          this.$refs.toAddressInput?.focus()
          showToast({ message: this.addrError, position: 'bottom' })
          return
        }
        if (!this.toAddress.trim() || this.toAddress.length <= 10) {
          this.$refs.toAddressInput?.focus()
          showToast({ message: this.$t('swap.cta.enterRecipient'), position: 'bottom' })
          return
        }
        return
      }
      showLoadingToast({ message: this.$t('swap.creatingOrder'), forbidClick: true, duration: 0 })
      try {
        const from = this.fromCoin.ticker
        const to = this.toCoin.ticker
        const amountFrom = String(this.fromAmount)
        const address = this.toAddress.trim()
        const extraId = this.toDestinationTag.trim()
        const fromCoin = String(this.fromCoin.coinRaw || this.fromCoin.sym || '').trim()
        const fromNetwork = String(this.fromCoin.networkRaw || this.fromCoin.network || '').trim()
        const toCoin = String(this.toCoin.coinRaw || this.toCoin.sym || '').trim()
        const toNetwork = String(this.toCoin.networkRaw || this.toCoin.network || '').trim()
        const fromImage = String(this.fromCoin.image || '').trim()
        const toImage = String(this.toCoin.image || '').trim()

        const meta = this.normalizeEstimateRes(this.estimateMeta || {})
        let rateVal = ''
        const v = Number(meta.rate)
        if (Number.isFinite(v) && v > 0) rateVal = v.toFixed(8)

        const order = await createFloatOrder({
          from,
          to,
          amountFrom,
          address,
          ...(extraId ? { extraId } : {}),
          ...(rateVal ? { rate: rateVal } : {}),
          fromCoin,
          fromNetwork,
          toCoin,
          toNetwork,
          fromImage,
          toImage,
          ...(this.estimateMeta?.id ? { rateId: this.estimateMeta.id } : {}),
        })

        saveOrder({
          ...order,
          rate: String(order?.rate ?? '').trim(),
          fromSym: this.fromCoin.sym,
          toSym: this.toCoin.sym,
          fromAmount: this.fromAmount,
          toAmount: this.toAmount,
          fromNetwork: String(this.fromCoin.network || '').trim(),
          toNetwork: String(this.toCoin.network || '').trim(),
          fromImage: String(this.fromCoin.image || '').trim(),
          toImage: String(this.toCoin.image || '').trim(),
          clientEstimateRate: rateVal,
          exchangeRate: rateVal,
        })
        closeToast()
        this.$router.push({ name: 'order-detail', params: { id: order.id } })
      } catch (e) {
        closeToast()
        showToast({
          message: e.msg || e.message || this.$t('swap.failedCreate'),
          position: 'bottom',
        })
      }
    },
  },
}
</script>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 0 16px 32px;
  box-sizing: border-box;
}

.header {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  padding: 20px 2px 16px;
  position: relative;
  z-index: 200;
}
.logo-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.logo-image {
  width: 38px;
  height: 38px;
  object-fit: contain;
  flex-shrink: 0;
}
.logo-text {
  font-size: clamp(22px, 4.8vw, 28px);
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.6px;
  white-space: nowrap;
}
.header-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.lang-overlay {
  position: fixed;
  inset: 0;
  z-index: 99;
}
.lang-switch {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 18px;
  padding: 0 12px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
}
.lang-switch:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.2);
}
.lang-icon {
  width: 17px;
  height: 17px;
  color: var(--text-secondary);
  transition: color 0.2s ease;
}
.lang-switch:hover .lang-icon {
  color: var(--text-primary);
}
.lang-text {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  transition: color 0.2s ease;
}
.lang-switch:hover .lang-text {
  color: #fff;
}
.lang-arrow {
  font-size: 12px;
  color: var(--text-secondary);
  opacity: 0.85;
  transition: transform 0.2s ease;
}
.lang-arrow.is-open {
  transform: rotate(180deg);
}
.lang-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: 8px 0;
  min-width: 140px;
  z-index: 999;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  animation: fadeInDown 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@keyframes fadeInDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
.lang-item {
  padding: 12px 16px;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  cursor: pointer;
  transition: background 0.2s ease;
}
.lang-item:hover {
  background: rgba(16, 185, 129, 0.12);
  color: var(--accent-emerald);
}
.lang-item.is-active {
  color: var(--accent-emerald);
  background: rgba(16, 185, 129, 0.1);
}

.market-strip.tagline-strip {
  width: 100%;
  margin-bottom: 24px;
  padding: 0 16px;
  box-sizing: border-box;
}
.tagline-banner {
  max-width: min(100%, 560px);
  margin: 0 auto;
  padding: 14px 24px;
  background: var(--bg-card);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-light);
  border-radius: 0;
  box-shadow:
    0 8px 28px rgba(0, 0, 0, 0.28),
    inset 0 0 0 1px rgba(255, 255, 255, 0.04),
    0 0 0 1px rgba(0, 240, 255, 0.06);
}
.strip-inner.tagline-inner {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 11px 15px;
  padding: 0;
  text-align: center;
}
.tagline-item {
  font-size: 19px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 0.08em;
  text-shadow: 0 0 28px rgba(0, 240, 255, 0.18), 0 0 40px rgba(0, 255, 163, 0.08);
}
.tagline-sep {
  font-size: 19px;
  font-weight: 600;
  color: var(--accent-cyan);
  opacity: 0.55;
  user-select: none;
}

.swap-panel {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 0;
  margin-bottom: 18px;
  box-shadow: none;
}
.side-label {
  font-size: 20px;
  color: rgba(255, 255, 255, 0.75);
  letter-spacing: 0.8px;
  text-transform: none;
  font-weight: 600;
}
.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.token-block {
  background: var(--bg-card);
  border-radius: 22px;
  padding: 18px 20px;
  margin-bottom: 4px;
  position: relative;
  overflow: visible;
  border: 1px solid var(--border-light);
  transition: all 0.25s ease;
  &:focus-within {
    border-color: rgba(16, 185, 129, 0.45);
    box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.12);
  }
}
.token-block-top {
  margin-bottom: 10px;
}
.token-block-bottom {
  margin-top: 0;
}
.embedded-flip {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #13171D;
  border: 1px solid rgba(16, 185, 129, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  cursor: pointer;
  z-index: 5;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
}
.embedded-flip:hover {
  border-color: var(--accent-emerald);
  background: #18221F;
}
.embedded-flip:active {
  transform: translateX(-50%) rotate(180deg) scale(0.92);
  border-color: var(--accent-emerald);
}
.flip-icon {
  font-size: 22px;
  color: var(--accent-emerald);
  transition: all 0.25s ease;
}
.embedded-flip:hover .flip-icon {
  color: var(--text-primary);
  text-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
}
.embedded-flip-bottom {
  bottom: -27px;
}
.embedded-flip-top {
  top: -22px;
}
.token-row {
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 8px;
}
.token-chip {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 0;
  cursor: pointer;
  transition: all 0.2s ease;
  &:active { transform: scale(0.95); }
}
.chip-meta {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  min-width: 0;
}
.chip-main {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.coin-av {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.av-text {
  font-size: 22px;
  font-weight: 700;
}
.coin-logo {
  width: 90%;
  height: 90%;
  object-fit: contain;
  display: block;
}
.chip-name {
  font-size: 34px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1;
  letter-spacing: 0.2px;
}
.chip-network {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  font-size: 15px;
  line-height: 1;
  font-weight: 600;
  color: #74572d;
  background: rgba(250, 199, 117, 0.85);
  border-radius: 6px;
  padding: 4px 6px;
}

.chip-network.net-badge {
  font-size: 14px;
  line-height: 1;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 7px;
  color: var(--net-color, #ffffff);
  background: var(--net-bg, #0052FF);
}
.chip-arrow {
  font-size: 18px;
  color: var(--text-secondary);
  margin-left: 0;
  margin-top: 2px;
  line-height: 1;
}

.amount-input {
  flex: 1;
  text-align: left;
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-primary);
  background: transparent;
  border: none;
  padding: 0;
  min-width: 0;
  font-family: var(--font-main);
  outline: none;
}
.amount-input::placeholder {
  color: var(--text-tertiary);
}
.receive-amount-wrap {
  flex: 1;
  text-align: left;
}
.receive-amount {
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-secondary);
}
.receive-input {
  width: 100%;
  text-align: left;
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-primary);
  background: transparent;
  border: none;
  padding: 0;
  min-width: 0;
  font-family: var(--font-main);
  outline: none;
}
.receive-input::placeholder {
  color: var(--text-tertiary);
}
.estimating-text {
  font-size: 24px;
  color: var(--accent-cyan);
  animation: pulse-text 1.5s infinite;
}
@keyframes pulse-text {
  0% { opacity: 0.6; }
  50% { opacity: 1; text-shadow: 0 0 8px rgba(16, 185, 129, 0.5); }
  100% { opacity: 0.6; }
}
.usd-hint {
  font-size: 18px;
  color: var(--text-tertiary);
  text-align: left;
  display: block;
  margin-top: -8px;
  min-height: 1.35em;
  line-height: 1.35;
}
.usd-hint--empty {
  opacity: 0;
  pointer-events: none;
}

.divider-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin: 14px 0;
}
.divider-line {
  flex: 1;
  height: 1px;
  background: var(--border-light);
}
.flip-btn {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--bg-input);
  border: 1px solid var(--border-light);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 16px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  &:active {
    transform: rotate(180deg) scale(0.9);
    background: rgba(255, 255, 255, 0.1);
    border-color: var(--accent-emerald);
    box-shadow: 0 0 15px rgba(16, 185, 129, 0.2);
  }
}
.flip-icon {
  font-size: 24px;
  color: var(--text-secondary);
}

.rate-row {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  padding: 12px 6px 0;
  border-top: none;
  margin-top: 8px;
}
.switch-area {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}
.details-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.stack-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.stack-item--full {
  width: 100%;
  justify-content: space-between;
}
.stack-label {
  font-size: 15px;
  color: var(--text-secondary);
  font-weight: 500;
}
.stack-val {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}
.custom-switch {
  width: 36px;
  height: 20px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  position: relative;
  transition: all 0.3s ease;
  border: 1px solid var(--border-light);
}
.custom-switch.is-on {
  background: var(--accent-emerald);
  border-color: var(--accent-emerald);
}
.switch-knob {
  width: 16px;
  height: 16px;
  background: #fff;
  border-radius: 50%;
  position: absolute;
  top: 1px;
  left: 2px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}
.custom-switch.is-on .switch-knob {
  transform: translateX(14px);
}
.switch-label {
  font-size: 16px;
  color: var(--text-secondary);
  font-weight: 500;
}

.section-card {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 0;
  margin-bottom: 18px;
  box-shadow: none;
}
.section-label {
  font-size: 16px;
  color: var(--text-secondary);
  letter-spacing: 0.4px;
  text-transform: none;
  font-weight: 600;
  margin-bottom: 10px;
  padding-left: 4px;
  display: block;
}
.addr-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  background: var(--bg-card);
  border-radius: 18px;
  border: 1px solid var(--border-light);
  transition: all 0.2s ease;
  &:focus-within {
    border-color: rgba(16, 185, 129, 0.45);
    box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.12);
  }
}
.addr-row + .addr-row {
  margin-top: 10px;
}
.addr-input {
  flex: 1;
  font-size: 22px;
  color: var(--text-primary);
  background: transparent;
  border: none;
  padding: 16px 20px;
  font-family: monospace;
  outline: none;
  min-width: 0;
}
.addr-input::placeholder {
  color: var(--text-tertiary);
  font-family: var(--font-main);
}
.paste-btn {
  background: transparent;
  padding: 10px 16px;
  flex-shrink: 0;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-right: 4px;
  &:active { transform: scale(0.95); }
}
.paste-btn:hover .paste-text {
  color: #fff;
  text-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
}
.paste-text {
  font-size: 18px;
  font-weight: 600;
  color: var(--accent-emerald);
  transition: all 0.2s ease;
}
.addr-error {
  font-size: 18px;
  color: var(--accent-red);
  margin-top: 8px;
  display: block;
}

.fee-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 24px;
}
.fee-cell {
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 20px;
  padding: 20px 24px;
}
.fee-label {
  font-size: 18px;
  color: var(--text-secondary);
  display: block;
  margin-bottom: 6px;
}
.fee-val {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary);
  display: block;
}

.cta-btn {
  width: 100%;
  background: var(--grad-btn);
  border-radius: 22px;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  box-shadow: 0 10px 28px rgba(16, 185, 129, 0.22);
  transition: all 0.25s ease;
  &:active:not(.cta-disabled) {
    transform: scale(0.98);
    box-shadow: 0 4px 16px rgba(16, 185, 129, 0.18);
  }
}
.cta-disabled {
  cursor: not-allowed;
}
.cta-text {
  font-size: 24px;
  font-weight: 700;
  color: #041A12;
  letter-spacing: 0.3px;
}

.net-eth { --net-color: #ffffff; --net-bg: #627EEA; }
.net-bsc, .net-bnb { --net-color: #000000; --net-bg: #F3BA2F; }
.net-trx { --net-color: #ffffff; --net-bg: #FF0013; }
.net-sol, .net-solana { --net-color: #ffffff; --net-bg: #9945FF; }
.net-matic, .net-polygon { --net-color: #ffffff; --net-bg: #8247E5; }
.net-arb, .net-arbitrum { --net-color: #ffffff; --net-bg: #28A0F0; }
.net-op, .net-optimism { --net-color: #ffffff; --net-bg: #FF0420; }
.net-avax, .net-avaxc { --net-color: #ffffff; --net-bg: #E84142; }
.net-base { --net-color: #ffffff; --net-bg: #0052FF; }
.net-btc { --net-color: #ffffff; --net-bg: #F7931A; }
.net-ltc { --net-color: #ffffff; --net-bg: #345D9D; }
.net-xrp { --net-color: #ffffff; --net-bg: #23292F; }
.net-xlm { --net-color: #ffffff; --net-bg: #14B6E7; }
.net-doge { --net-color: #000000; --net-bg: #C2A633; }
.net-bch { --net-color: #000000; --net-bg: #8DC351; }
.net-bdx { --net-color: #ffffff; --net-bg: #1f6a44; }
.net-zksync { --net-color: #ffffff; --net-bg: #2a4f95; }
.net-linea { --net-color: #000000; --net-bg: #d5f0f4; }
.net-scroll { --net-color: #000000; --net-bg: #f6e6c8; }
.net-ton { --net-color: #ffffff; --net-bg: #0098EA; }
.net-apt { --net-color: #ffffff; --net-bg: #2f3b4a; }
.net-sui { --net-color: #ffffff; --net-bg: #3898EC; }
.net-liquid { --net-color: #ffffff; --net-bg: #2f4f8f; }
.net-ada, .net-cardano { --net-color: #ffffff; --net-bg: #0033AD; }

.net-erc20 { --net-color: #ffffff; --net-bg: #627EEA; }
.net-bep20 { --net-color: #000000; --net-bg: #F3BA2F; }
.net-trc20 { --net-color: #ffffff; --net-bg: #FF0013; }
.net-mainnet { --net-color: #ffffff; --net-bg: #0052FF; }
.net-testnet { --net-color: #000000; --net-bg: #F3BA2F; }

.net-bsc-mainnet, .net-bsc-testnet { --net-color: #000000; --net-bg: #F3BA2F; }
.net-eth-mainnet, .net-ethereum { --net-color: #ffffff; --net-bg: #627EEA; }
.net-tron, .net-tron-mainnet { --net-color: #ffffff; --net-bg: #FF0013; }
.picker-coin-price {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
}
</style>
