<template>
  <div class="page">
    <div class="app-container">
      <!-- Progress Tracker -->
      <section class="progress-section card">
          <div class="stepper">
              <template v-for="step in 5" :key="step">
                  <div class="step" :class="{ active: currentStepNumber === step, completed: currentStepNumber > step || currentStepNumber === 5 }">
                      <div class="step-icon">
                          <i v-if="currentStepNumber > step || (currentStepNumber === 5 && step === 5)" class="fas fa-check"></i>
                          <i v-else-if="currentStepNumber === step" class="fas fa-spinner fa-spin"></i>
                          <span v-else>{{ step }}</span>
                      </div>
                      <span class="step-label">{{ $t(stepLabels[step-1]) }}</span>
                  </div>
                  <div v-if="step < 5" class="step-line" :class="{ active: currentStepNumber > step }"></div>
              </template>
          </div>
      </section>

      <!-- Main Content Area -->
      <main class="exchange-panel">
          
          <!-- Left/Top: Payment Action -->
          <section class="payment-section card" id="dynamic-action-card">
              
              <!-- State 1: Awaiting -->
              <div v-if="currentStepNumber === 1" class="state-content active">
                  <div class="payment-header" style="text-align: center; margin-bottom: 10px;">
                      <h2 style="font-size: 1.8rem; margin-bottom: 8px;">{{ $t('orderDetail.send') }} <span class="highlight">{{ displayFromAmount }} {{ order.fromSym }}</span><span
                        v-if="displayFromNetwork"
                        class="payment-net-badge net-badge"
                        :class="`net-${displayFromNetworkSlug}`"
                      >{{ displayFromNetwork }}</span></h2>
                      <p class="subtitle" style="font-size: 0.9rem;">{{ $t('orderDetail.startsAfter') }}</p>
                  </div>

                  <div class="qr-container" v-if="payinAddress">
                      <img :src="qrCodeDataUrl || `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${payinAddress}&bgcolor=1a1b23&color=00e5ff`" alt="QR Code" class="qr-code">
                  </div>

                  <div class="address-box" v-if="payinAddress">
                      <label>{{ $t('orderDetail.toAddress', { sym: order.fromSym }) }}</label>
                      <div class="input-group">
                          <input type="text" :value="payinAddress" readonly id="deposit-address">
                          <button class="copy-btn" @click="copyAddressBtn" :aria-label="$t('common.copy')" ref="copyBtn">
                              <i class="fas fa-copy"></i> {{ $t('common.copy') }}
                          </button>
                      </div>
                  </div>

                  <div class="warning-text">
                      <i class="fas fa-info-circle"></i> {{ $t('orderDetail.warningOnly', { sym: order.fromSym }) }}
                  </div>
              </div>

              <!-- State -1: Failed/Expired -->
              <div v-if="currentStepNumber === -1" class="state-content active">
                  <div class="state-icon-large" style="background: rgba(245, 158, 11, 0.08); box-shadow: 0 0 30px rgba(245, 158, 11, 0.15);">
                      <i class="fas fa-exclamation-triangle" style="color: var(--warning);"></i>
                  </div>
                  <h2 style="font-size: 1.5rem; margin-bottom: 12px; text-align: center; color: var(--warning);">{{ statusLabel }}</h2>
                  <p style="color: var(--text-muted); text-align: center; line-height: 1.6;">{{ statusSub }}</p>
                  <button class="action-btn" @click="$router.push('/')" style="margin-top: 20px; padding: 12px 24px; background: var(--primary); color: #000; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">{{ $t('orderDetail.startNew') }}</button>
              </div>

              <!-- State 2: Confirming -->
              <div v-if="currentStepNumber === 2" class="state-content active">
                  <div class="state-icon-large pulse-warning"><i class="fas fa-network-wired"></i></div>
                  <h2 style="font-size: 1.5rem; margin-bottom: 12px; text-align: center;">{{ $t('orderDetail.confirmingTitle') }}</h2>
                  <p style="color: var(--text-muted); text-align: center; line-height: 1.6;">{{ $t('orderDetail.confirmingDesc') }}</p>
                  <div class="progress-bar-container" style="width: 100%; height: 6px; background: rgba(0,0,0,0.3); border-radius: 3px; margin-top: 20px; overflow: hidden;">
                      <div style="width: 50%; height: 100%; background: var(--warning); border-radius: 3px; transition: width 0.5s ease; animation: progress-pulse 2s infinite;"></div>
                  </div>
              </div>

              <!-- State 3: Exchanging -->
              <div v-if="currentStepNumber === 3" class="state-content active">
                  <div class="state-icon-large pulse-primary"><i class="fas fa-sync fa-spin"></i></div>
                  <h2 style="font-size: 1.5rem; margin-bottom: 12px; text-align: center;">{{ $t('orderDetail.exchangingTitle') }}</h2>
                  <p style="color: var(--text-muted); text-align: center; line-height: 1.6;">{{ $t('orderDetail.exchangingDesc', { from: order.fromSym, to: order.toSym }) }}</p>
              </div>

              <!-- State 4: Sending -->
              <div v-if="currentStepNumber === 4" class="state-content active">
                  <div class="state-icon-large pulse-primary"><i class="fas fa-paper-plane"></i></div>
                  <h2 style="font-size: 1.5rem; margin-bottom: 12px; text-align: center;">{{ $t('orderDetail.sendingTitle') }}</h2>
                  <p style="color: var(--text-muted); text-align: center; line-height: 1.6;">{{ $t('orderDetail.sendingDesc', { amount: displayToAmount, sym: order.toSym }) }}</p>
              </div>

              <!-- State 5: Completed -->
              <div v-if="currentStepNumber === 5" class="state-content active">
                  <div class="state-icon-large success-glow"><i class="fas fa-check-circle" style="color: var(--success);"></i></div>
                  <h2 style="font-size: 1.5rem; margin-bottom: 12px; text-align: center;">{{ $t('orderDetail.completedTitle') }}</h2>
                  <p style="color: var(--text-muted); text-align: center; line-height: 1.6;">{{ $t('orderDetail.completedDesc') }}</p>
                  <button class="action-btn" @click="$router.push('/')" style="margin-top: 20px; padding: 12px 24px; background: var(--primary); color: #000; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">{{ $t('orderDetail.startNew') }}</button>
              </div>

          </section>

          <!-- Right/Bottom: Order Details -->
          <section class="details-section card">
              <div class="detail-header">
                  <h3>{{ $t('orderDetail.detailsTitle') }}</h3>
                  <span class="tx-id">{{ $t('orderDetail.idLabel', { id: order.id }) }} <i class="fas fa-clone" @click="copy(order.id)" style="cursor:pointer; margin-left: 5px;"></i></span>
              </div>

                  <div class="exchange-amounts">
                  <div class="amount-row">
                      <span class="label">{{ $t('orderDetail.youSend') }}</span>
                      <div class="value">
                        <img
                          v-if="order.fromImage"
                          class="coin-icon-img"
                          :src="order.fromImage"
                          :alt="order.fromSym || ''"
                          loading="lazy"
                        />
                        {{ displayFromAmount }} {{ order.fromSym }}<span
                          v-if="displayFromNetwork"
                          class="payment-net-badge net-badge amount-net-badge"
                          :class="`net-${displayFromNetworkSlug}`"
                        >{{ displayFromNetwork }}</span>
                      </div>
                  </div>
                  <div class="amount-icon"><i class="fas fa-arrow-down"></i></div>
                  <div class="amount-row">
                      <span class="label">{{ $t('orderDetail.youGet') }}</span>
                      <div class="value highlight-green">
                        <img
                          v-if="order.toImage"
                          class="coin-icon-img"
                          :src="order.toImage"
                          :alt="order.toSym || ''"
                          loading="lazy"
                        />
                        {{ displayToAmount }} {{ order.toSym }}<span
                          v-if="displayToNetwork"
                          class="payment-net-badge net-badge amount-net-badge"
                          :class="`net-${displayToNetworkSlug}`"
                        >{{ displayToNetwork }}</span>
                      </div>
                  </div>
              </div>

              <div class="divider"></div>

              <div class="info-list">
                  <div class="info-item">
                      <span>{{ $t('orderDetail.exchangeRate') }}</span>
                      <span>1 {{ order.fromSym }} = {{ exchangeRateDisplay }} {{ order.toSym }}</span>
                  </div>

              </div>

              <div class="divider"></div>

              <div class="address-details">
                  <div class="info-item vertical">
                      <span>{{ $t('orderDetail.destinationAddress', { sym: order.toSym }) }}</span>
                      <span class="mono-text">{{ order.payoutAddress || order.toAddress }} <i class="fas fa-clone" @click="copy(order.payoutAddress || order.toAddress)" style="cursor:pointer; margin-left: 5px;"></i></span>
                  </div>
                  <div class="info-item vertical mt-3" v-if="order.refundAddress">
                      <span>{{ $t('orderDetail.refundAddressLabel', { sym: order.fromSym }) }}</span>
                      <span class="mono-text">{{ order.refundAddress }} <i class="fas fa-clone" @click="copy(order.refundAddress)" style="cursor:pointer; margin-left: 5px;"></i></span>
                  </div>
                  <div class="info-item vertical mt-3" v-if="payinHash">
                      <span>{{ $t('orderDetail.payinHash') }}</span>
                      <span class="mono-text">{{ payinHash }} <i class="fas fa-clone" @click="copy(payinHash)" style="cursor:pointer; margin-left: 5px;"></i></span>
                  </div>
                  <div class="info-item vertical mt-3" v-if="payoutHash">
                      <span>{{ $t('orderDetail.payoutHash') }}</span>
                      <span class="mono-text">{{ payoutHash }} <i class="fas fa-clone" @click="copy(payoutHash)" style="cursor:pointer; margin-left: 5px;"></i></span>
                  </div>
              </div>
          </section>
      </main>

    </div>

    <!-- Font Awesome -->
    <component :is="'style'">
      @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
      @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');
    </component>
  </div>
</template>

<script>
import { showToast } from 'vant'
import QRCode from 'qrcode'
import { getOrderStatus, ORDER_STATUS } from '@/utils/api.js'
import { fetchUserOrders } from '@/utils/api/user.js'
import { getToken } from '@/utils/user.js'
import { getOrders, updateOrderStatus } from '@/utils/storage.js'
import { fmtDate, shortAddress, copyToClipboard } from '@/utils/format.js'

export default {
  name: 'OrderDetailView',
  data() {
    return {
      order: {},
      qrCodeDataUrl: '',
      refreshing: false,
      pollTimer: null,
      stepLabels: [
        'orderDetail.steps.awaiting',
        'orderDetail.steps.confirming',
        'orderDetail.steps.exchanging',
        'orderDetail.steps.sending',
        'orderDetail.steps.completed',
      ],
    }
  },
  computed: {
    currentStepNumber() {
      const s = this.normalizedStatus
      if (['failed', 'refunded', 'expired', 'overdue'].includes(s)) return -1
      if (s === 'waiting') return 1
      if (s === 'hold' || s === 'confirming') return 2
      if (s === 'exchanging') return 3
      if (s === 'sending') return 4
      if (s === 'finished') return 5
      return 1
    },
    normalizedStatus() {
      const raw = String(this.order.status || '').toLowerCase()
      const aliasMap = {
        new: 'waiting',
        pending: 'waiting',
        created: 'waiting',
        verifying: 'confirming',
        confirmed: 'confirming',
        swapping: 'exchanging',
        exchanging: 'exchanging',
        sending_to_user: 'sending',
        sendingtouser: 'sending',
        sent: 'sending',
        completed: 'finished',
        complete: 'finished',
        success: 'finished',
        cancelled: 'failed',
        canceled: 'failed',
      }
      return aliasMap[raw] || raw
    },
    showPayinSection() {
      const terminalStatuses = ['finished', 'failed', 'refunded', 'expired']
      if (!this.normalizedStatus) return true
      if (terminalStatuses.includes(this.normalizedStatus)) return false
      return true
    },
    payinAddress() {
      return (
        this.order.payinAddress ||
        this.order.payin_address ||
        this.order.depositAddress ||
        this.order.deposit_address ||
        ''
      )
    },
    payinHash() {
      return (
        this.order.payinHash ||
        this.order.payin_hash ||
        this.order.payinTx ||
        this.order.payinTxId ||
        this.order.payinTransactionHash ||
        ''
      )
    },
    payoutHash() {
      return (
        this.order.payoutHash ||
        this.order.payout_hash ||
        this.order.payoutTx ||
        this.order.payoutTxId ||
        this.order.payoutTransactionHash ||
        ''
      )
    },
    statusInfo() {
      if (ORDER_STATUS[this.normalizedStatus]) return ORDER_STATUS[this.normalizedStatus]
      const fallbackLabel = this.humanizeStatus(this.order.status) || this.$t('orderStatus.waiting')
      return {
        label: fallbackLabel,
        step: -1,
        color: '#888780',
      }
    },
    statusLabel() {
      const info = this.statusInfo
      return info.labelKey ? this.$t(info.labelKey) : info.label
    },
    statusColor() {
      return this.statusInfo.color
    },
    stepsDone() {
      return Math.max(0, this.statusInfo.step)
    },
    stepsActive() {
      return this.statusInfo.step < 0 ? -1 : this.statusInfo.step
    },
    statusIcon() {
      const s = this.normalizedStatus
      if (s === 'finished') return '✓'
      if (s === 'failed' || s === 'refunded') return '✕'
      return '⟳'
    },
    statusSub() {
      const s = this.normalizedStatus
      if (s === 'finished') return this.$t('orderDetail.statusSub.finished')
      if (['expired', 'overdue'].includes(s)) return this.$t('orderDetail.statusSub.expired')
      if (['failed', 'refunded'].includes(s)) return this.$t('orderDetail.statusSub.failed')
      if (s === 'waiting') return this.$t('orderDetail.statusSub.waiting')
      return this.$t('orderDetail.statusSub.default')
    },
    exchangeRateDisplay() {
      const apiRate = String(
        this.order.rate || this.order.exchange_rate || ''
      ).trim()
      if (apiRate) return apiRate
      return '—'
    },
    useActualAmounts() {
      return ['sending', 'finished'].includes(this.normalizedStatus)
    },
    /** exchanging 及之后链上已有实际进出额时，优先用接口 amountFrom / amountTo */
    preferLiveAmountFromTo() {
      return ['exchanging', 'sending', 'finished'].includes(this.normalizedStatus)
    },
    displayFromAmount() {
      if (this.preferLiveAmountFromTo) {
        const raw = this.order.amountFrom ?? this.order.amount_from
        if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
          const n = Number(raw)
          if (Number.isFinite(n) && n > 0) return this.formatAmount(raw)
        }
      }
      let val = ''
      if (this.useActualAmounts && this.order.actualAmountFrom) val = this.order.actualAmountFrom
      else val = this.order.expectedAmountFrom || this.order.fromAmount || this.order.actualAmountFrom || ''
      return this.formatAmount(val)
    },
    displayToAmount() {
      if (this.preferLiveAmountFromTo) {
        const raw = this.order.amountTo ?? this.order.amount_to
        if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
          const n = Number(raw)
          if (Number.isFinite(n) && n > 0) return this.formatAmount(raw)
        }
      }
      let val = ''
      if (this.useActualAmounts && this.order.actualAmountTo) val = this.order.actualAmountTo
      else val = this.order.expectedAmountTo || this.order.toAmount || this.order.actualAmountTo || ''
      return this.formatAmount(val)
    },
    displayCreated() {
      const t = this.order.savedAt || this.order.createdAt
      if (!t) return '—'
      return fmtDate(t)
    },
    networkFee() {
      return this.formatAmount(this.order.networkFee || '0.00060506')
    },
    fromCoinName() {
      if (this.order.fromName) return this.order.fromName
      return this.order.fromSym === 'USDT' ? 'Tether Ethereum Chain' : (this.order.fromSym || 'Coin')
    },
    toCoinName() {
      if (this.order.toName) return this.order.toName
      return this.order.toSym === 'ETH' ? 'Ethereum' : (this.order.toSym || 'Coin')
    },
    displayFromNetwork() {
      return String(this.order.fromNetwork || '').trim()
    },
    displayFromNetworkSlug() {
      return String(this.displayFromNetwork || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
    },
    displayToNetwork() {
      return String(this.order.toNetwork || '').trim()
    },
    displayToNetworkSlug() {
      return String(this.displayToNetwork || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
    },
  },
  watch: {
    '$route.params.id': {
      immediate: true,
      handler(id) {
        void this.loadOrder(id)
      },
    },
    payinAddress: {
      immediate: true,
      handler(val) {
        this.generateQrCode(val)
      },
    },
  },
  beforeUnmount() {
    clearInterval(this.pollTimer)
  },
  methods: {
    formatAmount(val, decimals = 8) {
      if (!val) return ''
      let str = String(val).trim()
      
      if (str.toLowerCase().includes('e')) {
        let num = Number(str)
        if (isNaN(num)) return str
        str = num.toFixed(20)
      }
      
      const regex = new RegExp(`^-?\\d+(?:\\.\\d{0,${decimals}})?`)
      const match = str.match(regex)
      if (!match) return str
      
      let res = match[0]
      if (res.includes('.')) {
         res = res.replace(/0+$/, '').replace(/\.$/, '')
      }
      return res
    },
    copyAddressBtn() {
      if (!this.payinAddress) return;
      this.copy(this.payinAddress);
      const btn = this.$refs.copyBtn;
      if (btn) {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fas fa-check"></i> ${this.$t('common.copy')}`;
        btn.style.background = '#00e5ff';
        btn.style.color = '#0f172a';

        setTimeout(() => {
            btn.innerHTML = originalHtml;
            btn.style.background = 'rgba(0, 229, 255, 0.1)';
            btn.style.color = '#00e5ff';
        }, 2000);
      }
    },
    humanizeStatus(value) {
      const raw = String(value || '').trim()
      if (!raw) return ''
      const normalized = raw
        .replace(/[_-]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .toLowerCase()
      return normalized.replace(/\b\w/g, (ch) => ch.toUpperCase())
    },
    fmtDate,
    shortAddress,
    shortAddr(addr) {
      return shortAddress(addr)
    },
    async generateQrCode(address) {
      const text = String(address || '').trim()
      if (!text) {
        this.qrCodeDataUrl = ''
        return
      }
      try {
        this.qrCodeDataUrl = await QRCode.toDataURL(text, {
          width: 200,
          margin: 1,
          color: {
            dark: '#00e5ff',
            light: '#1a1b23',
          },
        })
      } catch {
        this.qrCodeDataUrl = ''
      }
    },
    async loadOrder(id) {
      clearInterval(this.pollTimer)
      const orderId = String(id || '').trim()
      if (!orderId) return

      const local = getOrders().find((o) => o.id === orderId)
      if (local) {
        this.order = this.normalizeOrder(local)
      } else if (getToken()) {
        try {
          const data = await fetchUserOrders({ id: orderId })
          const row = (data.list || [])[0]
          if (row) {
            const normalized = this.normalizeOrder(row)
            this.order = normalized
            updateOrderStatus(orderId, normalized)
          } else {
            this.order = this.normalizeOrder({ id: orderId, status: 'waiting' })
          }
        } catch {
          this.order = this.normalizeOrder({ id: orderId, status: 'waiting' })
        }
      } else {
        this.order = this.normalizeOrder({ id: orderId, status: 'waiting' })
      }

      if (!['finished', 'failed', 'refunded', 'expired'].includes(this.normalizedStatus)) {
        this.startPolling()
      }
    },
    normalizeOrder(raw) {
      const order = raw || {}
      const fromSym = String(order.fromSym || order.fromCoin || order.currencyFrom || '').toUpperCase()
      const toSym = String(order.toSym || order.toCoin || order.currencyTo || '').toUpperCase()
      const rawCreatedAt = Number(order.createdAt)
      const createdAt =
        Number.isFinite(rawCreatedAt) && rawCreatedAt > 0
          ? (rawCreatedAt > 10000000000000 ? Math.floor(rawCreatedAt / 1000) : rawCreatedAt)
          : order.createdAt
      return {
        ...order,
        status: String(order.status || '').toLowerCase() || 'waiting',
        fromSym: fromSym || order.fromSym || '',
        toSym: toSym || order.toSym || '',
        fromNetwork: String(order.fromNetwork || order.from_network || '').trim(),
        toNetwork: String(order.toNetwork || order.to_network || '').trim(),
        fromImage: String(order.fromImage || order.from_image || '').trim(),
        toImage: String(order.toImage || order.to_image || '').trim(),
        clientEstimateRate: String(order.clientEstimateRate || order.client_estimate_rate || '').trim(),
        exchangeRate: String(order.exchangeRate || '').trim(),
        rate: (() => {
          const v =
            order.rate ??
            order.exchange_rate ??
            (order.raw && typeof order.raw === 'object' ? order.raw.rate : undefined)
          if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim()
          return ''
        })(),
        payinAddress:
          order.payinAddress ||
          order.payin_address ||
          order.depositAddress ||
          order.deposit_address ||
          '',
        payoutAddress: order.payoutAddress || order.toAddress || '',
        amountFrom:
          order.amountFrom ??
          order.amount_from ??
          (order.actualAmountFrom != null ? order.actualAmountFrom : ''),
        amountTo:
          order.amountTo ??
          order.amount_to ??
          (order.actualAmountTo != null ? order.actualAmountTo : ''),
        actualAmountFrom: order.actualAmountFrom || order.amountFrom || '',
        actualAmountTo: order.actualAmountTo || order.amountTo || '',
        expectedAmountFrom: order.expectedAmountFrom || order.amountExpectedFrom || order.fromAmount || '',
        expectedAmountTo: order.expectedAmountTo || order.amountExpectedTo || order.toAmount || order.expectedAmountTo || '',
        fromAmount: order.fromAmount || order.amountExpectedFrom || order.amountFrom || '',
        toAmount: order.toAmount || order.amountExpectedTo || order.amountTo || order.expectedAmountTo || '',
        payinHash:
          order.payinHash ||
          order.payin_hash ||
          order.payinTx ||
          order.payinTxId ||
          order.payinTransactionHash ||
          '',
        payoutHash:
          order.payoutHash ||
          order.payout_hash ||
          order.payoutTx ||
          order.payoutTxId ||
          order.payoutTransactionHash ||
          '',
        serviceFee: order.serviceFee || order.changellyFee || order.apiExtraFee || '',
        createdAt,
      }
    },
    extractStatusPayload(res) {
      if (!res || typeof res !== 'object') return {}
      const fromResult =
        res.result && typeof res.result === 'object' && !Array.isArray(res.result) ? res.result : {}
      if (Array.isArray(res.list) && res.list.length) {
        return { ...res, ...fromResult, ...res.list[0] }
      }
      const data = res.data
      if (data && typeof data === 'object') {
        const dataResult =
          data.result && typeof data.result === 'object' && !Array.isArray(data.result)
            ? data.result
            : {}
        if (Array.isArray(data.list) && data.list.length) {
          return { ...res, ...data, ...dataResult, ...data.list[0] }
        }
        return { ...res, ...data, ...dataResult }
      }
      return Object.keys(fromResult).length ? { ...res, ...fromResult } : res
    },
    async refreshStatus() {
      if (this.refreshing) return
      this.refreshing = true
      try {
        const res = await getOrderStatus(this.order.id)
        const payload = this.extractStatusPayload(res)
        const normalized = this.normalizeOrder({ ...this.order, ...payload })
        this.order = normalized
        updateOrderStatus(this.order.id, normalized)
        if (['finished', 'failed', 'refunded', 'expired'].includes(normalized.status)) {
          clearInterval(this.pollTimer)
        }
      } catch {
        showToast({ message: this.$t('orderDetail.fetchStatusFailed'), position: 'bottom' })
      } finally {
        this.refreshing = false
      }
    },
    startPolling() {
      this.refreshStatus()
      this.pollTimer = setInterval(() => this.refreshStatus(), 10000)
    },
    copy(text) {
      if (!text) return
      copyToClipboard(text)
      showToast({ message: this.$t('common.copied'), position: 'bottom' })
    },
  },
}
</script>

<style scoped>
.page {
    --bg-main: #0B0E14;
    --bg-card: rgba(20, 24, 32, 0.6);
    --bg-input: rgba(255, 255, 255, 0.03);
    --bg-card-hover: rgba(30, 36, 48, 0.7);
    --primary: #00F0FF;
    --primary-hover: #00d6e6;
    --success: #00FFA3;
    --warning: #F59E0B;
    --text-main: #FFFFFF;
    --text-muted: #8E9BAE;
    --border: rgba(255, 255, 255, 0.08);
    --radius-lg: 24px;
    --radius-md: 16px;
    --radius-sm: 12px;
    --font-main: 'Outfit', sans-serif;
    --grad-primary: linear-gradient(135deg, var(--primary), var(--success));

    background-color: var(--bg-main);
    color: var(--text-main);
    font-family: var(--font-main);
    line-height: 1.5;
    min-height: 100vh;
    display: flex;
    justify-content: center;
    padding: 40px 20px 100px;
    background-image: 
        radial-gradient(circle at 15% 50%, rgba(0, 240, 255, 0.04) 0%, transparent 50%),
        radial-gradient(circle at 85% 30%, rgba(0, 255, 163, 0.04) 0%, transparent 50%);
    background-attachment: fixed;
}

.app-container {
    width: 100%;
    max-width: 900px;
    display: flex;
    flex-direction: column;
    gap: 24px;
}

/* Header */
.status-header {
    text-align: center;
    margin-bottom: 10px;
}

.status-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(245, 158, 11, 0.1);
    color: var(--warning);
    padding: 6px 16px;
    border-radius: 20px;
    font-weight: 500;
    font-size: 0.9rem;
    margin-bottom: 16px;
    border: 1px solid rgba(245, 158, 11, 0.2);
}

.pulse-warning {
    animation: pulse 2s infinite;
}

@keyframes pulse {
    0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.4); }
    70% { box-shadow: 0 0 0 10px rgba(245, 158, 11, 0); }
    100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
}

.status-header h1 {
    font-size: 2.5rem;
    font-weight: 700;
    margin-bottom: 8px;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}

.highlight {
    color: var(--text-main);
    text-shadow: 0 0 15px rgba(255, 255, 255, 0.3);
}

.payment-net-badge.net-badge {
    display: inline-flex;
    align-items: center;
    margin-left: 10px;
    font-size: 0.85rem;
    line-height: 1;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 6px;
    vertical-align: middle;
    color: var(--net-color, #ffffff);
    background: var(--net-bg, #0052FF);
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
.net-ada, .net-cardano { --net-color: #ffffff; --net-bg: #0033AD; }

.net-erc20 { --net-color: #ffffff; --net-bg: #627EEA; }
.net-bep20 { --net-color: #000000; --net-bg: #F3BA2F; }
.net-trc20 { --net-color: #ffffff; --net-bg: #FF0013; }
.net-tron, .net-tron-mainnet { --net-color: #ffffff; --net-bg: #FF0013; }

.highlight-green {
    color: var(--success);
}

.subtitle {
    color: var(--text-muted);
    font-size: 1rem;
}

/* Main Panel */
.exchange-panel {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
}

@media (max-width: 768px) {
    .exchange-panel {
        grid-template-columns: 1fr;
    }
}

.card {
    background: var(--bg-card);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    padding: 28px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.02);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s ease;
}

.card:hover {
    border-color: rgba(0, 240, 255, 0.2);
    box-shadow: 0 12px 40px rgba(0, 240, 255, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.02);
}

/* Payment Section */
.payment-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
}

.qr-container {
    background: #fff;
    padding: 12px;
    border-radius: var(--radius-md);
    box-shadow: 0 0 20px rgba(0, 229, 255, 0.15);
}

.qr-code {
    display: block;
    width: 180px;
    height: 180px;
}

.state-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    animation: fadeIn 0.4s ease forwards;
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
}

.state-icon-large {
    font-size: 3rem;
    color: var(--primary);
    margin-bottom: 24px;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 240, 255, 0.08);
    box-shadow: 0 0 30px rgba(0, 240, 255, 0.15);
    position: relative;
}

.state-icon-large::after {
    content: '';
    position: absolute;
    top: -4px; left: -4px; right: -4px; bottom: -4px;
    border-radius: 50%;
    border: 2px dashed currentColor;
    opacity: 0.5;
    animation: ring-spin 8s linear infinite;
}

.pulse-primary {
    animation: pulse-primary 2s infinite;
}

@keyframes pulse-primary {
    0% { box-shadow: 0 0 0 0 rgba(0, 240, 255, 0.4); }
    70% { box-shadow: 0 0 0 15px rgba(0, 240, 255, 0); }
    100% { box-shadow: 0 0 0 0 rgba(0, 240, 255, 0); }
}

@keyframes progress-pulse {
    0% { opacity: 1; }
    50% { opacity: 0.6; }
    100% { opacity: 1; }
}

.success-glow {
    background: rgba(16, 185, 129, 0.1);
    box-shadow: 0 0 20px rgba(16, 185, 129, 0.3);
}

.action-btn:hover {
    background: var(--primary-hover) !important;
    transform: translateY(-2px);
    transition: all 0.2s ease;
}

.address-box {
    width: 100%;
}

.address-box label {
    display: block;
    color: var(--text-muted);
    font-size: 0.85rem;
    margin-bottom: 8px;
}

.input-group {
    display: flex;
    background: var(--bg-input);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    overflow: hidden;
    transition: all 0.3s ease;
}

.input-group:focus-within {
    border-color: rgba(0, 240, 255, 0.3);
    box-shadow: 0 0 15px rgba(0, 240, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
}

.input-group input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text-main);
    padding: 16px 20px;
    font-family: monospace;
    font-size: 1rem;
    outline: none;
}

.copy-btn {
    background: rgba(0, 240, 255, 0.1);
    color: var(--primary);
    border: none;
    border-left: 1px solid var(--border);
    padding: 0 24px;
    cursor: pointer;
    font-weight: 600;
    font-size: 1rem;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    gap: 8px;
}

.copy-btn:hover {
    background: rgba(0, 240, 255, 0.2);
    color: var(--primary);
}

.copy-btn:active {
    background: var(--primary);
    color: #000;
}

.warning-text {
    background: rgba(245, 158, 11, 0.05);
    border-left: 3px solid var(--warning);
    padding: 12px 16px;
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    font-size: 0.85rem;
    color: var(--text-muted);
    display: flex;
    gap: 10px;
    align-items: flex-start;
    width: 100%;
    box-sizing: border-box;
}

.warning-text i {
    color: var(--warning);
    margin-top: 2px;
}

/* Details Section */
.detail-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
}

.detail-header h3 {
    font-size: 1.2rem;
    font-weight: 500;
}

.tx-id {
    font-family: monospace;
    color: var(--text-muted);
    font-size: 0.85rem;
    background: rgba(0,0,0,0.3);
    padding: 4px 8px;
    border-radius: 4px;
}

.exchange-amounts {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.amount-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: var(--bg-input);
    padding: 20px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    transition: all 0.3s ease;
}

.amount-row:hover {
    border-color: rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.05);
}

.amount-row .label {
    color: var(--text-muted);
    font-size: 0.9rem;
}

.amount-row .value {
    font-size: 1.2rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.amount-row .value .amount-net-badge {
    margin-left: 0;
}

.coin-icon-img {
    width: 32px;
    height: 32px;
    min-width: 32px;
    min-height: 32px;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
}

.amount-icon {
    text-align: center;
    color: var(--text-muted);
    font-size: 1.2rem;
}

.divider {
    height: 1px;
    background: var(--border);
    margin: 20px 0;
}

.info-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.info-item {
    display: flex;
    justify-content: space-between;
    font-size: 0.9rem;
}

.info-item span:first-child {
    color: var(--text-muted);
}

.info-item span:last-child {
    font-weight: 500;
}

.info-item.vertical {
    flex-direction: column;
    gap: 4px;
}

.mono-text {
    font-family: monospace;
    font-size: 0.85rem;
    color: var(--text-muted) !important;
    word-break: break-all;
}

.mt-3 {
    margin-top: 16px;
}

/* Progress Tracker */
.stepper {
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: relative;
    padding: 0 10px;
}

.step {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    z-index: 2;
}

.step-icon {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--bg-card);
    backdrop-filter: blur(10px);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-muted);
    font-weight: 600;
    transition: all 0.3s ease;
    position: relative;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}

.step.active .step-icon {
    border-color: var(--primary);
    background: rgba(0, 240, 255, 0.1);
    color: var(--primary);
    box-shadow: 0 0 15px rgba(0, 240, 255, 0.3);
}

.step.active .step-icon::before {
    content: '';
    position: absolute;
    top: -4px; left: -4px; right: -4px; bottom: -4px;
    border-radius: 50%;
    border: 2px solid transparent;
    border-top-color: var(--primary);
    border-right-color: var(--primary);
    animation: ring-spin 1s linear infinite;
}

@keyframes ring-spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}

.step.completed .step-icon {
    background: var(--grad-primary);
    border-color: transparent;
    color: #000000;
    box-shadow: 0 0 15px rgba(0, 255, 163, 0.3);
}

.step-label {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-weight: 500;
}

.step.active .step-label {
    color: var(--primary);
}

.step-desc {
    font-size: 0.7rem;
    color: var(--text-muted);
    opacity: 0.6;
    text-align: center;
    max-width: 90px;
    line-height: 1.2;
    margin-top: -6px; /* Brings it closer to the label */
}

.step.active .step-desc {
    opacity: 0.9;
    color: var(--text-main);
}

.step-line {
    flex: 1;
    height: 2px;
    background: var(--border);
    margin: 0 8px;
    position: relative;
    top: -10px;
    z-index: 1;
}

.step-line.active {
    background: var(--primary);
}

@media (max-width: 600px) {
    .progress-section {
        padding: 12px 6px;
    }
    
    .stepper {
        width: 100%;
        padding: 0 2px;
    }

    .step-icon {
        width: 28px;
        height: 28px;
        font-size: 12px;
    }

    .step-label {
        font-size: 0.65rem;
    }

    .step-line {
        margin: 0 4px;
    }
}
</style>
