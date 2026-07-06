<template>
  <div class="page">
    <div class="header">
      <div class="logo-row">
        <img src="/logo.svg" alt="Uchange" class="logo-image" />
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
        <div class="live-badge">
          <span class="live-dot" />
          <span class="live-text">{{ $t('common.live') }}</span>
        </div>
      </div>
    </div>

    <PrivacyDashboard />

    <div class="swap-panel">
      <div class="token-block token-block-top">
        <div class="label-row">
          <div class="side-label">{{ $t('swap.youPay') }}</div>
          <span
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
              @input="onToInput"
            />
          </div>
        </div>
        <span
          class="usd-hint"
          :class="{ 'usd-hint--empty': !toHint }"
        >{{ toHint || '\u200b' }}</span>
      </div>

      <div class="rate-row">
        <div class="switch-area" @click="toggleFixedRate">
          <div class="custom-switch" :class="{ 'is-on': isFixedRate }">
            <div class="switch-knob"></div>
          </div>
          <span class="switch-label">{{ $t('swap.fixedRate') }}</span>
        </div>
          <div class="stack-item">
            <span class="stack-label">{{ $t('swap.estimatedRate') }}</span>
            <span class="stack-val">{{ displayRate }}</span>
          </div>
      </div>
    </div>

    <div class="section-card">
      <span class="section-label">{{ $t('swap.recipientAddress', { sym: toCoin.sym }) }}</span>
      <div class="addr-row">
        <input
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

      <template v-if="isFixedRate">
        <div class="divider-line" style="margin: 16px 0;" />

        <span class="section-label">{{ $t('swap.refundAddress', { sym: fromCoin.sym }) }}</span>
        <div class="addr-row">
          <input
            class="addr-input"
            v-model="refundAddress"
            :placeholder="$t('swap.enterAddress', { sym: fromCoin.sym })"
            @input="validateRefundAddress"
          />
          <button type="button" class="paste-btn" @click="pasteAddress('refundAddress')">
            <span class="paste-text">{{ $t('common.paste') }}</span>
          </button>
        </div>
        <div
          v-if="fromCoin.extraIdName && fromCoin.extraIdName.trim()"
          class="addr-row"
        >
          <input
            class="addr-input"
            v-model="refundDestinationTag"
            :placeholder="$t('swap.enterExtraId', { name: fromCoin.extraIdName })"
            @input="validateRefundAddress"
          />
        </div>
        <span v-if="refundAddrError" class="addr-error">{{ refundAddrError }}</span>
      </template>
    </div>



    <button type="button" class="cta-btn" :class="{ 'cta-disabled': !canExchange }" @click="doExchange">
      <span class="cta-text">{{ ctaLabel }}</span>
    </button>

    <Teleport to="body">
      <div v-if="pickerOpen" class="picker-overlay" @click.self="closePicker">
        <div class="picker-sheet" @click.stop>
          <div class="picker-handle" />
          <div class="picker-header">
            <span class="picker-title">{{ $t('swap.selectToken') }}</span>
            <button type="button" class="picker-close" @click="closePicker">
              <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
          <div class="picker-search-wrap">
            <input class="picker-search" v-model="searchQuery" :placeholder="$t('common.search')" @input="onPickerSearchInput" />
          </div>
          <div class="picker-list" @scroll="onPickerListScroll">
            <button
              type="button"
              v-for="c in filteredCoins"
              :key="c.pairKey || c.sym"
              class="picker-item"
              @click="selectCoin(c)"
            >
              <div class="coin-av" :style="{ background: c.image ? 'transparent' : c.bg, color: c.tx }">
                <img
                  v-if="c.image"
                  :src="c.image"
                  :alt="c.sym"
                  class="coin-logo"
                  loading="lazy"
                  @error="onCoinImageError(c)"
                />
                <span v-else class="av-text">{{ c.icon }}</span>
              </div>
              <div class="picker-item-info">
                <div class="picker-coin-header">
                  <span class="picker-coin-name">{{ c.sym }}</span>
                  <span
                    class="picker-coin-sym net-badge"
                    :class="`net-${(c.network || '').toLowerCase()}`"
                  >{{ c.network }}</span>
                </div>
                <span class="picker-coin-fullname">{{ c.fullName || c.name }}</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script>
import { showLoadingToast, closeToast, showToast } from 'vant'
import {
  getFloatRateEstimate,
  getFixRateEstimate,
  getFixedRateEstimate,
  getSimpleMarket,
  getFromOptions,
  getInitToOptions,
  getDefaultHomeCoins,
  checkPairs,
  searchCoins,
  validateAddressByCurrency,
  createFloatOrder,
  createFixOrder,
} from '@/utils/api.js'
import { saveOrder } from '@/utils/storage.js'
import { fmtUsd, fmtAmount } from '@/utils/format.js'
import { resolveTokenIconUrl } from '@/utils/tokenIcon.js'
import { SUPPORT_LOCALES, setLocale } from '@/locales'
import PrivacyDashboard from '@/components/PrivacyDashboard.vue'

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
  components: { PrivacyDashboard },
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
      refundAddress: '',
      refundDestinationTag: '',
      addrError: '',
      refundAddrError: '',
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
      toEstimateTimer: null,
      validateAddrTimer: null,
      validateAddrReqSeq: 0,
      validateRefundAddrTimer: null,
      validateRefundAddrReqSeq: 0,
      estimateReqSeq: 0,
      rateTimer: null,
      isFixedRate: false,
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

      if (this.isFixedRate) {
        const result = this.formatDecimal(meta.result, 5)
        if (result === '—') return '—'
        return `1 ${this.fromCoin.sym} = ${result} ${this.toCoin.sym}`
      }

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
      const refundRequiredWhenFixed = this.isFixedRate ? this.refundAddress.trim().length > 10 : true
      const refundAddressValidWhenFixed = this.isFixedRate ? !this.refundAddrError : true
      return (
        parseFloat(this.fromAmount) > 0 &&
        this.toAddress.length > 10 &&
        refundRequiredWhenFixed &&
        !this.addrError &&
        refundAddressValidWhenFixed &&
        !this.estimating
      )
    },
    ctaLabel() {
      if (!this.fromAmount || parseFloat(this.fromAmount) <= 0) return this.$t('swap.cta.exchange')
      if (!this.toAddress) return this.$t('swap.cta.enterRecipient')
      if (this.isFixedRate && !this.refundAddress.trim()) return this.$t('swap.cta.enterRefund')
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
    clearTimeout(this.toEstimateTimer)
    clearTimeout(this.searchTimer)
    clearTimeout(this.validateAddrTimer)
    clearTimeout(this.validateRefundAddrTimer)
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

    syncRefundDestinationTagVisibility() {
      if (!(this.fromCoin.extraIdName && this.fromCoin.extraIdName.trim())) {
        this.refundDestinationTag = ''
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
          this.syncRefundDestinationTagVisibility()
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
          this.syncRefundDestinationTagVisibility()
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
          fixRateEnabled: this.isFixedRate,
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
          fixRateEnabled: this.isFixedRate,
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

    onToInput() {
      clearTimeout(this.estimateTimer)
      clearTimeout(this.toEstimateTimer)
      this.estimateInputSide = 'to'
      const v = parseFloat(this.toAmount)
      if (!v || v <= 0) {
        this.fromAmount = ''
        return
      }
      if (!this.isFixedRate) this.isFixedRate = true
      this.toEstimateTimer = setTimeout(() => this.fetchFixedEstimateByTo(), 600)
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
          fixRateEnabled: this.isFixedRate,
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
        const res = this.isFixedRate
          ? await getFixRateEstimate(params)
          : await getFloatRateEstimate(params)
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

    async fetchFixedEstimateByTo() {
      const v = parseFloat(this.toAmount)
      if (!v) return
      const reqSeq = ++this.estimateReqSeq
      this.estimating = true
      try {
        const params = {
          from: String(this.fromCoin.ticker || this.fromCoin.sym || '').toLowerCase(),
          to: String(this.toCoin.ticker || this.toCoin.sym || '').toLowerCase(),
          amountTo: String(v),
        }
        const res = await getFixedRateEstimate(params)
        if (reqSeq !== this.estimateReqSeq) return
        const norm = this.normalizeEstimateRes(res)
        this.estimateMeta = norm
        this.applyLimitsFromEstimate(norm)
        this.fromAmount = fmtAmount(norm.amountFrom ?? res.amountFrom ?? '')
        this.toAmount = fmtAmount(norm.amountTo ?? res.amountTo ?? '')
      } catch (e) {
        if (reqSeq !== this.estimateReqSeq) return
        this.estimateMeta = null
        this.applyLimitsFromError(e)
      } finally {
        if (reqSeq === this.estimateReqSeq) this.estimating = false
      }
    },

    async toggleFixedRate() {
      this.isFixedRate = !this.isFixedRate
      if (!this.isFixedRate) {
        this.refundAddrError = ''
      }
      clearTimeout(this.estimateTimer)
      this.clearLatestLimits()
      await this.loadToOptions()
      if (this.pickerOpen && this.searchQuery.trim()) this.fetchSearchCoins(this.searchQuery.trim(), false)
      if (parseFloat(this.fromAmount) > 0) this.fetchEstimate()
    },

    flipCoins() {
      ;[this.fromCoin, this.toCoin] = [this.toCoin, this.fromCoin]
      this.syncRefundDestinationTagVisibility()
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
        this.syncRefundDestinationTagVisibility()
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

    validateRefundAddress() {
      clearTimeout(this.validateRefundAddrTimer)
      this.refundAddrError = ''
      const addr = this.refundAddress.trim()
      if (!addr) return

      this.validateRefundAddrTimer = setTimeout(() => {
        this.validateRefundAddressNow()
      }, 300)
    },

    async validateRefundAddressNow() {
      const reqSeq = ++this.validateRefundAddrReqSeq
      const address = this.refundAddress.trim()
      if (!address) {
        this.refundAddrError = ''
        return
      }
      try {
        const res = await validateAddressByCurrency({
          currency: this.fromCoin?.ticker,
          address,
          extraId: this.refundDestinationTag?.trim() || undefined,
        })
        if (reqSeq !== this.validateRefundAddrReqSeq) return
        if (res?.result === false) {
          this.refundAddrError = this.$t('swap.addressError')
          return
        }
        this.refundAddrError = ''
      } catch (e) {
        if (reqSeq !== this.validateRefundAddrReqSeq) return
        this.refundAddrError = e?.msg || e?.message || this.$t('swap.invalidAddress')
      }
    },

    async pasteAddress(field = 'toAddress') {
      try {
        const text = await navigator.clipboard.readText()
        if (field === 'toAddress') {
          this.toAddress = text
          this.validateAddress()
        } else {
          this.refundAddress = text
          this.validateRefundAddress()
        }
      } catch {
        showToast({ message: this.$t('common.clipboardUnavailable'), position: 'bottom' })
      }
    },

    async doExchange() {
      if (!this.canExchange) return
      showLoadingToast({ message: this.$t('swap.creatingOrder'), forbidClick: true, duration: 0 })
      try {
        const from = this.fromCoin.ticker
        const to = this.toCoin.ticker
        const amountFrom = String(this.fromAmount)
        const amountTo = String(this.toAmount)
        const address = this.toAddress.trim()
        const refundAddress = this.refundAddress.trim()
        const extraId = this.toDestinationTag.trim()
        const refundExtraId = this.refundDestinationTag.trim()
        const fromCoin = String(this.fromCoin.coinRaw || this.fromCoin.sym || '').trim()
        const fromNetwork = String(this.fromCoin.networkRaw || this.fromCoin.network || '').trim()
        const toCoin = String(this.toCoin.coinRaw || this.toCoin.sym || '').trim()
        const toNetwork = String(this.toCoin.networkRaw || this.toCoin.network || '').trim()
        const fromImage = String(this.fromCoin.image || '').trim()
        const toImage = String(this.toCoin.image || '').trim()

        const meta = this.normalizeEstimateRes(this.estimateMeta || {})
        let rateVal = ''
        if (this.isFixedRate) {
          const v = Number(meta.result)
          if (Number.isFinite(v) && v > 0) rateVal = v.toFixed(5)
        } else {
          const v = Number(meta.rate)
          if (Number.isFinite(v) && v > 0) rateVal = v.toFixed(8)
        }

        let order
        if (this.isFixedRate) {
          const rateId = this.estimateMeta?.id
          if (!rateId) throw { msg: this.$t('swap.missingRateId') }
          if (!amountTo) throw { msg: this.$t('swap.missingAmountTo') }
          const fixPayload = {
            from,
            to,
            amountTo,
            address,
            refundAddress,
            fromCoin,
            fromNetwork,
            toCoin,
            toNetwork,
            fromImage,
            toImage,
            ...(extraId ? { extraId } : {}),
            ...(refundExtraId ? { refundExtraId } : {}),
            rateId,
          }
          order = await createFixOrder(fixPayload)
        } else {
          order = await createFloatOrder({
            from,
            to,
            amountFrom,
            address,
            ...(rateVal ? { rate: rateVal } : {}),
            fromCoin,
            fromNetwork,
            toCoin,
            toNetwork,
            fromImage,
            toImage,
            ...(refundAddress ? { refundAddress } : {}),
            ...(refundExtraId ? { refundExtraId } : {}),
            ...(this.estimateMeta?.id ? { rateId: this.estimateMeta.id } : {}),
          })
        }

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
  padding: 32px 16px 20px;
  position: relative;
  z-index: 200;
}
.logo-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}
.logo-image {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  box-shadow: 0 0 15px var(--border-glow);
  object-fit: cover;
}
.logo-text {
  font-size: clamp(24px, 5vw, 32px);
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.5px;
  white-space: nowrap;
}
.header-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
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
  gap: 8px;
  background: rgba(0, 240, 255, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(0, 240, 255, 0.3);
  box-shadow: 0 0 12px rgba(0, 240, 255, 0.1);
  border-radius: 20px;
  padding: 8px 16px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
}
.lang-switch:hover {
  background: rgba(0, 240, 255, 0.15);
  border-color: rgba(0, 240, 255, 0.6);
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.2);
  transform: translateY(-1px);
}
.lang-icon {
  width: 20px;
  height: 20px;
  color: var(--accent-cyan);
  transition: all 0.2s ease;
}
.lang-switch:hover .lang-icon {
  color: #fff;
  filter: drop-shadow(0 0 8px rgba(0, 240, 255, 0.8));
}
.lang-text {
  font-size: 16px;
  font-weight: 700;
  color: var(--accent-cyan);
  text-shadow: 0 0 8px rgba(0, 240, 255, 0.3);
  transition: color 0.2s ease;
}
.lang-switch:hover .lang-text {
  color: #fff;
}
.lang-arrow {
  font-size: 14px;
  color: var(--accent-cyan);
  opacity: 0.8;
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
  background: rgba(0, 240, 255, 0.1);
  color: var(--accent-cyan);
}
.lang-item.is-active {
  color: var(--accent-cyan);
  background: rgba(0, 240, 255, 0.08);
}
.live-badge {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  background: rgba(0, 255, 163, 0.1);
  border: 1px solid rgba(0, 255, 163, 0.2);
  border-radius: 20px;
  padding: 6px 16px;
  box-shadow: 0 0 10px rgba(0, 255, 163, 0.1);
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-emerald);
  box-shadow: 0 0 8px var(--accent-emerald);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(0, 255, 163, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(0, 255, 163, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(0, 255, 163, 0); }
}
.live-text {
  font-size: 18px;
  color: var(--accent-emerald);
  font-weight: 600;
  letter-spacing: 0.5px;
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
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 32px;
  padding: 28px;
  margin-bottom: 16px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.02);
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
  background: var(--bg-input);
  border-radius: 24px;
  padding: 20px 24px;
  margin-bottom: 4px;
  position: relative;
  overflow: visible;
  border: 1px solid transparent;
  transition: all 0.3s ease;
  &:focus-within {
    border-color: rgba(0, 240, 255, 0.4);
    box-shadow: 0 0 15px rgba(0, 240, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
  }
}
.token-block-top {
  margin-bottom: 18px;
}
.token-block-bottom {
  margin-top: 0;
}
.embedded-flip {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--bg-card);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-light);
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  cursor: pointer;
  z-index: 5;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
}
.embedded-flip:hover {
  border-color: rgba(0, 240, 255, 0.4);
  box-shadow: 0 8px 24px rgba(0, 240, 255, 0.15), inset 0 0 0 1px rgba(255, 255, 255, 0.05);
  background: rgba(20, 24, 32, 0.8);
}
.embedded-flip:active {
  transform: translateX(-50%) rotate(180deg) scale(0.92);
  border-color: var(--accent-cyan);
}
.flip-icon {
  font-size: 22px;
  color: var(--text-secondary);
  transition: all 0.3s ease;
}
.embedded-flip:hover .flip-icon {
  color: var(--text-primary);
  text-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
}
.embedded-flip-bottom {
  bottom: -31px;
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
  50% { opacity: 1; text-shadow: 0 0 8px rgba(0, 240, 255, 0.5); }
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
    border-color: var(--accent-cyan);
    box-shadow: 0 0 15px rgba(0, 240, 255, 0.2);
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
  padding: 20px 0 0;
  border-top: 1px solid var(--border-light);
  margin-top: 24px;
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
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 24px;
  padding: 24px;
  margin-bottom: 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
}
.section-label {
  font-size: 20px;
  color: rgba(255, 255, 255, 0.75);
  letter-spacing: 0.8px;
  text-transform: none;
  font-weight: 600;
  margin-bottom: 12px;
  display: block;
}
.addr-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  background: var(--bg-input);
  border-radius: 16px;
  border: 1px solid transparent;
  transition: all 0.2s ease;
  &:focus-within {
    border-color: rgba(0, 255, 163, 0.4);
    background: rgba(255, 255, 255, 0.05);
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
  text-shadow: 0 0 8px rgba(0, 255, 163, 0.6);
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
  border-radius: 24px;
  padding: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  box-shadow: 0 8px 32px var(--border-glow);
  transition: all 0.3s ease;
  &:active:not(.cta-disabled) {
    transform: scale(0.98);
    box-shadow: 0 4px 16px var(--border-glow);
  }
}
.cta-disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}
.cta-text {
  font-size: 26px;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.picker-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.picker-sheet {
  background: rgba(15, 18, 25, 0.95);
  backdrop-filter: blur(30px);
  -webkit-backdrop-filter: blur(30px);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 32px 32px 0 0;
  padding: 0 0 60px;
  width: 100%;
  max-height: 95vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.5);
  animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
@keyframes slideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.picker-handle {
  width: 60px;
  height: 6px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 3px;
  margin: 16px auto;
}
.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px 16px;
}
.picker-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  display: block;
}
.picker-close {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 8px;
  margin-right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  border-radius: 50%;
}
.picker-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-primary);
}
.picker-search-wrap {
  padding: 0 32px 16px;
}
.picker-search {
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-input);
  border-radius: 16px;
  padding: 16px 20px;
  font-size: 24px;
  font-family: var(--font-main);
  color: var(--text-primary);
  border: 1px solid var(--border-light);
  outline: none;
  transition: all 0.2s ease;
  &:focus {
    border-color: rgba(0, 240, 255, 0.4);
    background: rgba(255, 255, 255, 0.05);
  }
}
.picker-search::placeholder {
  color: var(--text-tertiary);
}
.picker-list {
  max-height: 72vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  &::-webkit-scrollbar { display: none; }
}
.picker-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 20px;
  padding: 22px 20px;
  width: 100%;
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.2s ease;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  &:active { background: rgba(255, 255, 255, 0.05); }
}
.picker-item:last-child {
  border-bottom: none;
}
.picker-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.picker-coin-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.picker-coin-name {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
}
.picker-coin-fullname {
  font-size: 19px;
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.4;
}

.picker-coin-sym.net-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: 0.2px;
  margin-top: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--net-color, #ffffff);
  background: var(--net-bg, #0052FF);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.picker-item .coin-av {
  width: 58px;
  height: 58px;
}
.picker-item .av-text {
  font-size: 24px;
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
