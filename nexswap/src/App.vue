<template>
  <div class="app-root">
    <router-view v-slot="{ Component }">
      <keep-alive :include="['SwapView', 'MarketView', 'OrdersView']">
        <component :is="Component" :key="route.meta.keepAlive ? route.name : route.fullPath" />
      </keep-alive>
    </router-view>

    <nav v-if="route.meta.tab" class="tab-bar" aria-label="Main">
      <RouterLink class="tab-item" :class="{ active: route.name === 'swap' }" to="/swap">
        <span class="tab-icon">⇄</span>
        <span class="tab-text">{{ t('nav.swap') }}</span>
      </RouterLink>
      <RouterLink class="tab-item" :class="{ active: route.name === 'market' }" to="/market">
        <span class="tab-icon">◈</span>
        <span class="tab-text">{{ t('nav.market') }}</span>
      </RouterLink>
      <RouterLink class="tab-item" :class="{ active: route.name === 'orders' }" to="/orders">
        <span class="tab-icon">☰</span>
        <span class="tab-text">{{ t('nav.orders') }}</span>
      </RouterLink>
      <RouterLink class="tab-item" :class="{ active: route.name === 'profile' }" to="/profile">
        <span class="tab-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </span>
        <span class="tab-text">{{ t('nav.profile') }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

const route = useRoute()
const { t } = useI18n()
</script>

<style lang="scss">
:root {
  --bg-main: #0B0E14;
  --bg-card: rgba(20, 24, 32, 0.6);
  --bg-input: rgba(255, 255, 255, 0.03);
  --border-light: rgba(255, 255, 255, 0.08);
  --border-glow: rgba(0, 240, 255, 0.3);
  
  --text-primary: #FFFFFF;
  --text-secondary: #8E9BAE;
  --text-tertiary: #5C6A82;
  
  --accent-cyan: #00F0FF;
  --accent-emerald: #00FFA3;
  --accent-red: #FF3366;
  
  --grad-primary: linear-gradient(135deg, var(--accent-cyan), var(--accent-emerald));
  --grad-btn: linear-gradient(90deg, #00F0FF, #0080FF);
  
  --font-main: 'Outfit', sans-serif;

  /* 与兑换 / 行情 / 订单页统一的字号阶梯 */
  --text-caption: 14px;
  --text-body: 16px;
  --text-list: 18px;
  --text-title: 22px;
  --touch-min: 44px;
  --tab-bar-h: 76px;
}

html {
  font-size: 16px;
}

html,
body,
#app {
  margin: 0;
  min-height: 100%;
  background: var(--bg-main);
  background-image: 
    radial-gradient(circle at 15% 50%, rgba(0, 240, 255, 0.03) 0%, transparent 50%),
    radial-gradient(circle at 85% 30%, rgba(0, 255, 163, 0.03) 0%, transparent 50%);
  background-attachment: fixed;
  color: var(--text-primary);
  font-family: var(--font-main);
  -webkit-tap-highlight-color: transparent;
  -webkit-font-smoothing: antialiased;
}

.app-root {
  min-height: 100vh;
  /* 预留底栏高度 + 刘海屏安全区，避免内容被挡住 */
  padding-bottom: calc(var(--tab-bar-h) + 8px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}

/* 贴底导航栏（全宽，贴合屏幕下缘 + safe-area） */
.tab-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-around;
  min-height: var(--tab-bar-h);
  padding: 8px 0 calc(8px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
  background: rgba(15, 18, 25, 0.88);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: none;
  border-top: 1px solid var(--border-light);
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -8px 28px rgba(0, 0, 0, 0.35);
}

.tab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  text-decoration: none;
  color: var(--text-tertiary);
  font-weight: 600;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  min-height: var(--touch-min);
  padding-top: 2px;
  padding-bottom: 10px;

  &::after {
    content: '';
    position: absolute;
    bottom: 2px;
    width: 0;
    height: 3px;
    background: var(--grad-primary);
    border-radius: 3px;
    transition: width 0.3s ease;
    box-shadow: 0 0 8px var(--accent-cyan);
    pointer-events: none;
  }

  &.active {
    color: var(--text-primary);
    transform: translateY(-1px);
    
    .tab-icon {
      color: var(--accent-cyan);
      text-shadow: 0 0 12px rgba(0, 240, 255, 0.4);
      filter: drop-shadow(0 0 6px rgba(0, 240, 255, 0.4));
    }

    &::after {
      width: 16px;
    }
  }
}

.tab-icon {
  font-size: 26px;
  line-height: 1;
  transition: all 0.3s ease;
  margin-top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;

  svg {
    width: 24px;
    height: 24px;
    display: block;
    stroke: currentColor;
    transition: all 0.3s ease;
  }
}

.tab-text {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.3px;
  line-height: 1.2;
  white-space: nowrap;
}

/* Custom Vant Toast Styling to match Web3/Cyberpunk theme */
.van-toast {
  background: rgba(20, 24, 32, 0.88) !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(0, 240, 255, 0.25) !important;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45), 0 0 16px rgba(0, 240, 255, 0.1) !important;
  border-radius: 14px !important;
  padding: 12px 20px !important;
  min-width: 120px !important;
  
  .van-toast__text {
    color: #ffffff !important;
    font-size: 14px !important;
    font-weight: 500 !important;
    font-family: var(--font-main) !important;
    letter-spacing: 0.2px;
  }
  
  /* Loading spinner color customization */
  .van-loading__spinner {
    color: var(--accent-cyan) !important;
  }
}
</style>
