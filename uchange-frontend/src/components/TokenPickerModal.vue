<template>
  <Teleport to="body">
    <div v-if="open" class="picker-overlay" @click.self="$emit('close')">
      <div class="picker-sheet" @click.stop>
        <div class="picker-handle" />
        <div class="picker-header">
          <span class="picker-title">{{ $t('swap.selectToken') }}</span>
          <button type="button" class="picker-close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div class="picker-search-wrap">
          <input
            class="picker-search"
            :value="searchQuery"
            :placeholder="$t('common.search')"
            @input="onInput"
          />
        </div>
        <div class="picker-list" @scroll="$emit('list-scroll', $event)">
          <button
            type="button"
            v-for="c in coins"
            :key="c.pairKey || c.sym"
            class="picker-item"
            @click="$emit('select', c)"
          >
            <div class="coin-av" :style="{ background: c.image ? 'transparent' : c.bg, color: c.tx }">
              <img
                v-if="c.image"
                :src="c.image"
                :alt="c.sym"
                class="coin-logo"
                loading="lazy"
                @error="$emit('image-error', c)"
              />
              <span v-else class="av-text">{{ c.icon }}</span>
            </div>
            <div class="picker-item-info">
              <div class="picker-coin-header">
                <span class="picker-coin-name">{{ c.sym }}</span>
                <span
                  v-if="c.network && c.network.trim() && c.network.trim() !== '-'"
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
</template>

<script setup>
defineProps({
  open: { type: Boolean, default: false },
  coins: { type: Array, default: () => [] },
  searchQuery: { type: String, default: '' },
})

const emit = defineEmits(['close', 'select', 'update:searchQuery', 'search-input', 'list-scroll', 'image-error'])

function onInput(e) {
  emit('update:searchQuery', e.target.value)
  emit('search-input', e)
}
</script>

<style scoped lang="scss">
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
  background: rgba(15, 18, 25, 0.96);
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
    border-color: rgba(16, 185, 129, 0.45);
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
.coin-av {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.av-text {
  font-size: 24px;
  font-weight: 700;
}
.coin-logo {
  width: 90%;
  height: 90%;
  object-fit: contain;
  display: block;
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
.net-tron, .net-tron-mainnet { --net-color: #ffffff; --net-bg: #FF0013; }
</style>
