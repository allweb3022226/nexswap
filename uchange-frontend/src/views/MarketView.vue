<template>
  <div class="page">
    <div class="market-toolbar">
      <div class="search-wrap">
        <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input class="search-input" v-model="searchQuery" :placeholder="$t('market.searchPlaceholder')" />
        <button v-if="searchQuery" type="button" class="search-clear" @click="searchQuery = ''" aria-label="Clear">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div class="sort-row">
        <div class="sort-inner">
          <button
            type="button"
            v-for="s in sorts"
            :key="s.key"
            class="sort-tab"
            :class="{ 'sort-active': isSortActive(s.key) }"
            @click="onSortClick(s.key)"
          >
            <span class="sort-text">{{ getSortLabel(s) }}</span>
          </button>
        </div>
      </div>

      <div class="col-header">
        <span class="col-name">{{ $t('market.columns.coin') }}</span>
        <span class="col-price">{{ $t('market.columns.price') }}</span>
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
            <span class="coin-sym-title">{{ c.sym }}</span>
            <span class="coin-sub">
              {{ c.name }}<template v-if="c.volumeText"> · {{ c.volumeText }}</template>
            </span>
          </div>
        </div>
        <span class="coin-price">{{ c.price ? fmtUsd(c.price) : '—' }}</span>
        <div class="chg-pill" :style="{ background: c.change >= 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)' }">
          <span class="chg-text" :style="{ color: c.change >= 0 ? '#34D399' : '#FB7185' }">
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
        { key: 'price', labelKey: 'market.columns.price' },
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
    isSortActive(key) {
      if (key === 'price') return this.sortBy === 'price_desc' || this.sortBy === 'price_asc'
      return this.sortBy === key
    },
    onSortClick(key) {
      if (key === 'price') {
        this.sortBy = this.sortBy === 'price_desc' ? 'price_asc' : 'price_desc'
        return
      }
      this.sortBy = key
    },
    getSortLabel(s) {
      if (s.key === 'price') {
        if (this.sortBy === 'price_desc') return this.$t('market.sort.priceDesc')
        if (this.sortBy === 'price_asc') return this.$t('market.sort.priceAsc')
        return `${this.$t('market.columns.price')} ⇅`
      }
      return this.$t(s.labelKey)
    },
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
  padding: 16px 16px 32px;
  box-sizing: border-box;
}

.market-toolbar {
  position: sticky;
  top: 0;
  z-index: 40;
  margin: -16px -16px 0;
  padding: 16px 16px 10px;
  background: rgba(11, 14, 17, 0.94);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.search-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 14px;
  padding: 0 16px;
  margin-bottom: 14px;
  transition: all 0.2s ease;
  &:focus-within {
    border-color: rgba(16, 185, 129, 0.45);
    background: rgba(255, 255, 255, 0.06);
  }
}
.search-icon {
  width: 20px;
  height: 20px;
  color: var(--text-tertiary);
  margin-right: 10px;
  flex-shrink: 0;
}
.search-input {
  flex: 1;
  min-width: 0;
  font-size: 18px;
  color: var(--text-primary);
  padding: 12px 0;
  background: transparent;
  border: none;
  outline: none;
  font-family: var(--font-main);
}
.search-input::placeholder {
  color: var(--text-tertiary);
}
.search-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: 6px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s ease, color 0.2s ease;
  svg {
    width: 15px;
    height: 15px;
  }
  &:hover {
    background: rgba(255, 255, 255, 0.14);
    color: var(--text-primary);
  }
}

.sort-row {
  margin-bottom: 12px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  &::-webkit-scrollbar { display: none; }
}
.sort-inner {
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  gap: 14px;
}
.sort-tab {
  background: transparent;
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.2s ease;
  &:hover {
    background: rgba(255, 255, 255, 0.05);
  }
  &:active { transform: scale(0.96); }
}
.sort-active {
  background: rgba(16, 185, 129, 0.14);
  &:hover {
    background: rgba(16, 185, 129, 0.18);
  }
}
.sort-text {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: color 0.2s ease;
}
.sort-active .sort-text {
  color: #34D399;
  font-weight: 600;
}

.col-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 4px 8px 2px;
  gap: 12px;
  box-sizing: border-box;
}
.col-name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 500;
  color: rgba(148, 163, 184, 0.82);
}
.col-price {
  width: 140px;
  flex-shrink: 0;
  margin-right: 64px;
  text-align: right;
  font-size: 14px;
  font-weight: 500;
  color: rgba(148, 163, 184, 0.82);
}
.col-chg {
  width: 96px;
  flex-shrink: 0;
  text-align: center;
  font-size: 14px;
  font-weight: 500;
  color: rgba(148, 163, 184, 0.82);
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
  gap: 0;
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
  background: transparent;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 0;
  padding: 14px 8px;
  width: 100%;
  box-sizing: border-box;
  cursor: default;
  text-align: left;
  transition: background 0.15s ease;
  gap: 12px;
  &:last-child {
    border-bottom: none;
  }
}
.coin-left {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}
.coin-av {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.av-text {
  font-size: 18px;
  font-weight: 700;
}
.coin-logo {
  width: 92%;
  height: 92%;
  object-fit: contain;
  display: block;
}
.coin-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.coin-sym-title {
  display: block;
  width: 100%;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.2;
}
.coin-sub {
  display: block;
  width: 100%;
  font-size: 14px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.coin-price {
  width: 140px;
  flex-shrink: 0;
  margin-right: 64px;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: right;
  font-family: var(--font-main);
  font-variant-numeric: tabular-nums;
}
.chg-pill {
  width: 96px;
  border-radius: 10px;
  padding: 7px 8px;
  margin: 0;
  text-align: center;
  box-sizing: border-box;
  flex-shrink: 0;
}
.chg-text {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
