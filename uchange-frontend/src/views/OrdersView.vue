<template>
  <div class="page">
    <div v-if="orders.length === 0" class="empty-state">
      <span class="empty-icon">⟳</span>
      <span class="empty-title">{{ $t('orders.empty') }}</span>
      <span class="empty-sub">{{ $t('orders.emptySub') }}</span>
      <button type="button" class="go-swap-btn" @click="goSwap">
        <span class="go-swap-text">{{ $t('orders.firstExchange') }}</span>
      </button>
    </div>

    <template v-else>
      <div class="orders-list">
        <button
          type="button"
          v-for="order in orders"
          :key="order.id"
          class="order-card"
          @click="goDetail(order.id)"
        >
          <div class="order-header">
            <div class="pair-row">
              <div class="token-icon-pair">
                <div class="token-icon-wrapper from-icon">
                  <img
                    v-if="order.fromImage"
                    :src="order.fromImage"
                    :alt="order.fromSym"
                    @error="order.fromImage = ''"
                    class="token-icon"
                  />
                  <span v-else class="token-text-icon">{{ order.fromSym.substring(0, 1) }}</span>
                </div>
                <div class="token-icon-wrapper to-icon">
                  <img
                    v-if="order.toImage"
                    :src="order.toImage"
                    :alt="order.toSym"
                    @error="order.toImage = ''"
                    class="token-icon"
                  />
                  <span v-else class="token-text-icon">{{ order.toSym.substring(0, 1) }}</span>
                </div>
              </div>
              <div class="pair-info">
                <span class="pair-from">{{ order.fromAmount }} {{ order.fromSym }}</span>
                <span class="pair-arrow-text">→</span>
                <span class="pair-to">{{ order.toAmount }} {{ order.toSym }}</span>
              </div>
            </div>
            <div class="status-badge" :style="getBadgeStyle(order.status)">
              <span class="badge-text" :style="{ color: getStatusColor(order.status) }">
                {{ getStatusLabel(order.status) }}
              </span>
            </div>
          </div>

          <div class="order-meta-row">
            <span class="order-id">{{ $t('orders.orderId', { id: order.id }) }}</span>
            <span class="order-date">{{ fmtDate(order.savedAt) }}</span>
          </div>

          <div class="progress-wrap">
            <div class="progress-track">
              <div v-for="(step, i) in stepLabels" :key="i" class="step-item">
                <div class="step-dot" :style="getDotStyle(order.status, i)" />
                <div v-if="i < stepLabels.length - 1" class="step-line" :style="getLineStyle(order.status, i)" />
              </div>
            </div>
            <div class="step-labels-row">
              <span
                v-for="(step, i) in stepLabels"
                :key="i"
                class="step-label"
                :style="getLabelStyle(order.status, i)"
              >
                {{ $t(step) }}
              </span>
            </div>
          </div>
        </button>
      </div>

      <button type="button" class="clear-btn" @click="confirmClear">
        <span class="clear-text">{{ $t('orders.clear') }}</span>
      </button>
    </template>
  </div>
</template>

<script>
import { showConfirmDialog, showToast } from 'vant'
import { getOrders, clearOrders } from '@/utils/storage.js'
import { ORDER_STATUS } from '@/utils/api.js'
import { fetchUserOrders } from '@/utils/api/user.js'
import { getToken } from '@/utils/user.js'
import { fmtDate } from '@/utils/format.js'
import { resolveTokenIconUrl } from '@/utils/tokenIcon.js'

export default {
  name: 'OrdersView',
  data() {
    return {
      orders: [],
      stepLabels: [
        'orders.steps.received',
        'orders.steps.confirm',
        'orders.steps.exchange',
        'orders.steps.done',
      ],
    }
  },
  mounted() {
    this.load()
  },
  activated() {
    this.load()
  },
  methods: {
    fmtDate,
    mapApiOrderToCard(row) {
      const fromSym = (row.fromSym || '').toLowerCase()
      const toSym = (row.toSym || '').toLowerCase()
      return {
        id: row.id,
        status: row.status || 'waiting',
        fromAmount: row.fromAmount || '',
        toAmount: row.toAmount || '',
        fromSym: row.fromSym || '',
        toSym: row.toSym || '',
        fromImage: resolveTokenIconUrl(row.fromImage || `/icons/${fromSym}.png`),
        toImage: resolveTokenIconUrl(row.toImage || `/icons/${toSym}.png`),
        savedAt: row.savedAt || Date.now(),
      }
    },
    async load() {
      if (getToken()) {
        try {
          const data = await fetchUserOrders()
          this.orders = (data.list || []).map((row) => this.mapApiOrderToCard(row))
        } catch (err) {
          showToast(err?.msg || '加载订单失败')
          this.orders = []
        }
        return
      }
      this.orders = getOrders().map(order => this.mapApiOrderToCard(order))
    },
    getStatus(statusKey) {
      return ORDER_STATUS[statusKey] || ORDER_STATUS['waiting']
    },
    getStatusLabel(key) {
      const info = this.getStatus(key)
      return info.labelKey ? this.$t(info.labelKey) : info.label
    },
    getStatusColor(key) {
      return this.getStatus(key).color
    },
    getBadgeStyle(key) {
      const color = this.getStatus(key).color
      return { background: `color-mix(in srgb, ${color} 15%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 30%, transparent)`, borderRadius: '16px', padding: '4px 12px' }
    },
    getDotStyle(statusKey, stepIndex) {
      const step = this.getStatus(statusKey).step
      if (step < 0) return { background: 'rgba(255,51,102,0.2)', borderColor: '#FF3366', boxShadow: '0 0 10px rgba(255,51,102,0.3)' }
      if (stepIndex < step) return { background: '#10B981', borderColor: '#10B981', boxShadow: '0 0 10px rgba(16, 185, 129,0.3)' }
      if (stepIndex === step) return { background: 'rgba(16, 185, 129,0.2)', borderColor: '#10B981', boxShadow: '0 0 15px rgba(16, 185, 129,0.4)' }
      return { background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.1)' }
    },
    getLineStyle(statusKey, stepIndex) {
      const step = this.getStatus(statusKey).step
      if (step < 0 || stepIndex >= step - 1) return { background: 'rgba(255,255,255,0.05)' }
      return { background: '#10B981', boxShadow: '0 0 8px rgba(16, 185, 129,0.3)' }
    },
    getLabelStyle(statusKey, stepIndex) {
      const step = this.getStatus(statusKey).step
      if (stepIndex < step) return { color: '#10B981' }
      if (stepIndex === step) return { color: '#10B981', textShadow: '0 0 10px rgba(16, 185, 129,0.4)' }
      return { color: 'var(--text-tertiary)' }
    },
    goDetail(id) {
      this.$router.push({ name: 'order-detail', params: { id } })
    },
    goSwap() {
      this.$router.push({ name: 'swap' })
    },
    confirmClear() {
      const isLoggedIn = Boolean(getToken())
      showConfirmDialog({
        title: this.$t('orders.clearConfirmTitle'),
        message: isLoggedIn
          ? this.$t('orders.clearLocalConfirmMessage')
          : this.$t('orders.clearConfirmMessage'),
        confirmButtonText: this.$t('common.confirm'),
        cancelButtonText: this.$t('common.cancel'),
      })
        .then(async () => {
          clearOrders()
          if (isLoggedIn) {
            showToast(this.$t('orders.clearLocalToast'))
            await this.load()
          } else {
            this.orders = []
          }
        })
        .catch(() => {})
    },
  },
}
</script>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24px 16px 32px;
  box-sizing: border-box;
  background-color: var(--bg-main);
  background-image: 
      radial-gradient(circle at 15% 50%, rgba(16, 185, 129, 0.04) 0%, transparent 50%),
      radial-gradient(circle at 85% 30%, rgba(16, 185, 129, 0.04) 0%, transparent 50%);
  background-attachment: fixed;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 120px 40px;
  gap: 16px;
}
.empty-icon {
  font-size: 80px;
  color: var(--text-tertiary);
  animation: float 3s ease-in-out infinite;
}
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}
.empty-title {
  font-size: 32px;
  font-weight: 700;
  color: var(--text-primary);
}
.empty-sub {
  font-size: 22px;
  color: var(--text-secondary);
  text-align: center;
  line-height: 1.4;
}
.go-swap-btn {
  background: rgba(16, 185, 129, 0.06);
  border: 1.5px solid rgba(16, 185, 129, 0.35);
  border-radius: 20px;
  padding: 16px 36px;
  margin-top: 24px;
  cursor: pointer;
  box-shadow: 0 4px 20px rgba(16, 185, 129, 0.08);
  transition: all 0.2s ease;
  &:active {
    transform: scale(0.95);
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.6);
  }
}
.go-swap-text {
  font-size: 22px;
  font-weight: 600;
  color: var(--accent-cyan);
}

.orders-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}
.order-card {
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 24px;
  padding: 24px;
  width: 100%;
  cursor: pointer;
  text-align: left;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.02);
  
  &:hover {
    border-color: rgba(16, 185, 129, 0.2);
    box-shadow: 0 12px 40px rgba(16, 185, 129, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.02);
  }
  &:active {
    transform: translateY(2px) scale(0.98);
  }
}
.order-header {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
}
.pair-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  flex: 1;
  flex-wrap: nowrap;
}
.token-icon-pair {
  display: flex;
  align-items: center;
  position: relative;
  width: 44px;
  height: 28px;
  flex-shrink: 0;
}
.token-icon-wrapper {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
  border: 1.5px solid #141820;
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  
  &.from-icon {
    left: 0;
    z-index: 2;
  }
  
  &.to-icon {
    left: 16px;
    z-index: 1;
  }
  
  .token-icon {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  
  .token-text-icon {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent-cyan);
  }
}
.pair-info {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.pair-from {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}
.pair-arrow-text {
  font-size: 16px;
  color: var(--text-tertiary);
  font-weight: bold;
}
.pair-to {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}
.badge-text {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.order-meta-row {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-bottom: 24px;
}
.order-id {
  font-size: 20px;
  color: var(--text-secondary);
  font-family: monospace;
}
.order-date {
  font-size: 20px;
  color: var(--text-tertiary);
}

.progress-track {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.step-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex: 1;
}
.step-item:last-child {
  flex: 0;
}
.step-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
  transition: all 0.3s ease;
}
.step-line {
  flex: 1;
  height: 3px;
  background: rgba(255, 255, 255, 0.05);
  margin: 0 4px;
  border-radius: 2px;
  transition: all 0.3s ease;
}
.step-labels-row {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-top: 10px;
}
.step-label {
  font-size: 16px;
  text-align: center;
  flex: 1;
  font-weight: 500;
}

.clear-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  width: 100%;
  background: none;
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
  &:active { opacity: 0.7; }
}
.clear-text {
  font-size: 22px;
  color: var(--text-tertiary);
  font-weight: 500;
}
</style>
