<template>
  <div class="page">
    <div class="market-toolbar">
      <div class="search-wrap">
        <span class="search-icon">⌕</span>
        <input class="search-input" v-model="searchQuery" :placeholder="$t('market.searchPlaceholder')" />
      </div>

      <div class="sort-row">
        <div class="sort-inner">
          <button
            type="button"
            v-for="s in sorts"
            :key="s.key"
            class="sort-tab"
            :class="{ 'sort-active': sortBy === s.key }"
            @click="sortBy = s.key"
          >
            <span class="sort-text">{{ $t(s.labelKey) }}</span>
          </button>
        </div>
      </div>

      <div class="col-header">
        <span class="col-name">{{ $t('market.columns.coin') }}</span>
        <span class="col-price">{{ $t('market.columns.price') }}</span>
        <span class="col-volume">{{ $t('market.columns.volume24h') }}</span>
        <span class="col-chg">{{ $t('market.columns.change24h') }}</span>
      </div>
    </div>

    <div v-if="loading" class="loading-wrap">
      <span class="loading-text">{{ $t('market.loading') }}</span>
    </div>

    <div v-else class="coin-list">
      <div
        v-for="c in displayCoins"
        :key="c.id"
        class="coin-row"
      >
        <div class="coin-left">
          <div class="coin-av" :style="{ background: c.iconUrl ? 'transparent' : c.bg, color: c.tx }">
            <img
              v-if="c.iconUrl"
              :src="c.iconUrl"
              :alt="c.sym"
              class="coin-logo"
              loading="lazy"
              @error="onIconError(c)"
            />
            <span v-else class="av-text">{{ c.icon }}</span>
          </div>
          <div class="coin-info">
            <span class="coin-name">{{ c.name }}</span>
            <span class="coin-sym">{{ c.sym }}</span>
          </div>
        </div>
        <span class="coin-price">{{ c.price ? fmtUsd(c.price) : '—' }}</span>
        <span class="coin-volume">{{ c.volumeText || '—' }}</span>
        <div class="chg-pill" :style="{ background: c.change >= 0 ? '#0F6E5620' : '#A32D2D20' }">
          <span class="chg-text" :style="{ color: c.change >= 0 ? '#1D9E75' : '#E24B4A' }">
            {{ fmtChange(c.change) }}
          </span>
        </div>
      </div>
      <div v-if="hasMoreToLoad" ref="loadMoreSentinel" class="load-more-wrap">
        <span class="load-more-hint">
          {{ $t('market.showingCount', { shown: displayCoins.length, total: sortedCoins.length }) }}
        </span>
      </div>
    </div>
  </div>
</template>

<script>
import { nextTick } from 'vue'
import { getSimpleMarket } from '@/utils/api.js'
import { fmtUsd, fmtChange } from '@/utils/format.js'
import { resolveMarketIconUrl } from '@/utils/tokenIcon.js'

export default {
  name: 'MarketView',
  data() {
    return {
      searchQuery: '',
      sortBy: 'market_cap',
      loading: true,
      marketRows: [],
      updatedAt: 0,
      stale: false,
      pageSize: 20,
      visibleCount: 20,
      sorts: [
        { key: 'market_cap', labelKey: 'market.sort.marketCap' },
        { key: 'price_desc', labelKey: 'market.sort.priceDesc' },
        { key: 'price_asc', labelKey: 'market.sort.priceAsc' },
        { key: 'gain', labelKey: 'market.sort.gain' },
        { key: 'loss', labelKey: 'market.sort.loss' },
      ],
      refreshTimer: null,
      loadMoreObserver: null,
    }
  },
  computed: {
    enrichedCoins() {
      return this.marketRows.map((item) => {
        const sym = String(item.symbol || '').toUpperCase()
        const name = String(item.name || sym)
        const fallbackChar = sym[0] || '?'
        const seed = sym
          .split('')
          .reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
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
        const theme = themes[seed % themes.length]
        const remoteIconUrl = String(item.icon || '').trim()
        const localIconUrl = resolveMarketIconUrl(item.localIcon)
        return {
          id: String(item.id || `${sym}-${name}`),
          sym,
          name,
          icon: fallbackChar,
          remoteIconUrl,
          iconUrl: localIconUrl || remoteIconUrl,
          price: Number(item.priceUsd || 0),
          volumeRaw: Number(item.volume24hRaw || 0),
          volumeText: String(item.volume24hText || ''),
          change: Number(item.change24h || 0),
          bg: theme.bg,
          tx: theme.tx,
        }
      })
    },
    filteredCoins() {
      const q = this.searchQuery.toLowerCase()
      if (!q) return this.enrichedCoins
      return this.enrichedCoins.filter(
        (c) => c.name.toLowerCase().includes(q) || c.sym.toLowerCase().includes(q),
      )
    },
    sortedCoins() {
      const arr = [...this.filteredCoins]
      switch (this.sortBy) {
        case 'price_desc':
          return arr.sort((a, b) => b.price - a.price)
        case 'price_asc':
          return arr.sort((a, b) => a.price - b.price)
        case 'gain':
          return arr.sort((a, b) => b.change - a.change)
        case 'loss':
          return arr.sort((a, b) => a.change - b.change)
        default:
          return arr
      }
    },
    displayCoins() {
      if (this.searchQuery.trim()) return this.sortedCoins
      return this.sortedCoins.slice(0, this.visibleCount)
    },
    hasMoreToLoad() {
      return !this.searchQuery.trim() && this.sortedCoins.length > this.displayCoins.length
    },
  },
  mounted() {
    this.fetchPrices()
  },
  activated() {
    this.refreshTimer = setInterval(() => this.fetchPrices(), 150000)
    this.initLoadMoreObserver()
  },
  deactivated() {
    clearInterval(this.refreshTimer)
    this.destroyLoadMoreObserver()
    this.visibleCount = this.pageSize
  },
  beforeUnmount() {
    clearInterval(this.refreshTimer)
    this.destroyLoadMoreObserver()
  },
  methods: {
    fmtUsd,
    fmtChange,
    onIconError(coin) {
      if (coin.remoteIconUrl && coin.iconUrl !== coin.remoteIconUrl) {
        coin.iconUrl = coin.remoteIconUrl
        return
      }
      coin.iconUrl = ''
    },
    async fetchPrices() {
      try {
        const { list, updatedAt, stale } = await getSimpleMarket()
        this.marketRows = list
        this.visibleCount = this.pageSize
        this.updatedAt = updatedAt
        this.stale = stale
      } catch (e) {
        console.warn('Market fetch failed', e)
      } finally {
        this.loading = false
        await nextTick()
        this.initLoadMoreObserver()
      }
    },
    loadMore() {
      this.visibleCount = Math.min(this.visibleCount + this.pageSize, this.sortedCoins.length)
    },
    initLoadMoreObserver() {
      this.destroyLoadMoreObserver()
      const el = this.$refs.loadMoreSentinel
      if (!el) return
      this.loadMoreObserver = new IntersectionObserver(
        (entries) => {
          const first = entries[0]
          if (!first?.isIntersecting) return
          if (!this.hasMoreToLoad) return
          this.loadMore()
        },
        { root: null, rootMargin: '0px 0px 120px 0px', threshold: 0.1 },
      )
      this.loadMoreObserver.observe(el)
    },
    destroyLoadMoreObserver() {
      if (!this.loadMoreObserver) return
      this.loadMoreObserver.disconnect()
      this.loadMoreObserver = null
    },
  },
}
</script>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24px 16px 32px;
  box-sizing: border-box;
}

.market-toolbar {
  position: sticky;
  top: 0;
  z-index: 40;
  margin: -24px -16px 0;
  padding: 24px 16px 16px;
  background: rgba(11, 14, 20, 0.92);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 12px 24px -8px rgba(0, 0, 0, 0.35);
}

.search-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  background: var(--bg-input);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--border-light);
  border-radius: 20px;
  padding: 0 20px;
  margin-bottom: 20px;
  transition: all 0.3s ease;
  &:focus-within {
    border-color: rgba(0, 240, 255, 0.4);
    box-shadow: 0 0 15px rgba(0, 240, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
  }
}
.search-icon {
  font-size: 24px;
  color: var(--text-secondary);
  margin-right: 12px;
}
.search-input {
  flex: 1;
  font-size: 22px;
  color: var(--text-primary);
  padding: 16px 0;
  background: transparent;
  border: none;
  outline: none;
  font-family: var(--font-main);
}
.search-input::placeholder {
  color: var(--text-tertiary);
}

.sort-row {
  margin-bottom: 16px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  &::-webkit-scrollbar { display: none; }
}
.sort-inner {
  display: flex;
  flex-direction: row;
  gap: 12px;
  padding-right: 16px;
}
.sort-tab {
  background: var(--bg-card);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--border-light);
  border-radius: 20px;
  padding: 10px 22px;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.25s ease;
  &:hover {
    border-color: rgba(0, 240, 255, 0.25);
    background: rgba(0, 240, 255, 0.04);
  }
  &:active { transform: scale(0.95); }
}
.sort-active {
  background: rgba(0, 240, 255, 0.12);
  border-color: rgba(0, 240, 255, 0.45);
  box-shadow: 0 0 18px rgba(0, 240, 255, 0.18), inset 0 0 0 1px rgba(0, 240, 255, 0.08);
  &:hover {
    background: rgba(0, 240, 255, 0.16);
    border-color: rgba(0, 240, 255, 0.55);
  }
}
.sort-text {
  font-size: 18px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: color 0.2s ease;
}
.sort-active .sort-text {
  color: var(--accent-cyan);
  font-weight: 600;
  text-shadow: 0 0 12px rgba(0, 240, 255, 0.35);
}

.col-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 0 20px 4px;
  gap: 20px;
}
.col-name {
  flex: 1;
  padding-left: 70px;
  font-size: 16px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-tertiary);
}
.col-price {
  width: 150px;
  text-align: right;
  font-size: 16px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-tertiary);
  transform: translateX(-80px);
}
.col-volume {
  width: 120px;
  text-align: right;
  font-size: 16px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-tertiary);
  transform: translateX(-50px);
}
.col-chg {
  width: 90px;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-tertiary);
}

.loading-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px;
}
.loading-text {
  font-size: 22px;
  color: var(--text-secondary);
  animation: pulse-text 1.5s infinite;
}
@keyframes pulse-text {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; text-shadow: 0 0 10px rgba(255, 255, 255, 0.3); }
}

.coin-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.load-more-wrap {
  margin-top: 12px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  min-height: 36px;
}
.load-more-hint {
  color: var(--text-secondary);
  font-size: 14px;
}
.coin-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  background: var(--bg-card);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-light);
  border-radius: 24px;
  padding: 16px 20px;
  width: 100%;
  cursor: default;
  text-align: left;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  gap: 20px;
}
.coin-left {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  flex: 1;
  min-width: 0;
}
.coin-av {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}
.av-text {
  font-size: 20px;
  font-weight: 700;
}
.coin-logo {
  width: 90%;
  height: 90%;
  object-fit: contain;
  display: block;
}
.coin-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.coin-name {
  display: block;
  width: 100%;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.coin-sym {
  font-size: 18px;
  color: var(--text-secondary);
}
.coin-price {
  width: 150px;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: right;
  font-family: var(--font-main);
  transform: translateX(-80px);
}
.coin-volume {
  width: 120px;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: right;
  font-family: var(--font-main);
  transform: translateX(-50px);
}
.chg-pill {
  width: 90px;
  border-radius: 12px;
  padding: 6px 10px;
  margin: 0;
  text-align: center;
  backdrop-filter: blur(4px);
  box-sizing: border-box;
}
.chg-text {
  font-size: 18px;
  font-weight: 600;
}
</style>
