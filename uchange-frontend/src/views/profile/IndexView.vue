<template>
  <div class="page profile-page">
    <!-- Header: Title & TOR Badge Row -->
    <div class="page-title-row">
      <h1 class="page-main-title">PROFILE</h1>
      <div class="tor-status-badge">
        <span class="dot pulse"></span>
        <span class="status-text">TOR Encrypted</span>
      </div>
    </div>

    <!-- Header: Logged-in User Area -->
    <div v-if="user.isLoggedIn" class="profile-header">
      <div class="header-main-row">
        <div class="user-info">
          <div class="avatar-wrap">
            <img :src="user.avatar" alt="Avatar" class="avatar" />
            <div v-if="levelLabel" class="vip-badge">{{ levelLabel }}</div>
          </div>
          <div class="user-details">
            <div class="nickname">{{ maskedNickname }}</div>
            <div class="uid">Stealth ID: {{ stealthId }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Header: Guest Welcome Card -->
    <div v-else class="guest-welcome-card">
      <div class="card-inner-glow"></div>
      <div class="guest-card-content-vertical">
        <h2 class="guest-card-title">{{ $t('profile.guestTitle') }}</h2>
        <p class="guest-card-desc">{{ $t('profile.guestDesc') }}</p>
        <button class="guest-register-btn-wide" @click="$router.push('/login')">
          {{ $t('profile.startNow') }}
        </button>
      </div>
    </div>

    <!-- Assets Card -->
    <div v-if="user.isLoggedIn" class="assets-card">
      <div class="assets-header">
        <span class="card-title">
          {{ $t('profile.assetAccount') }} 
          <span class="eye-toggle" @click="toggleBalances" :title="showBalances ? $t('profile.hideBalances') : $t('profile.showBalances')">
            {{ showBalances ? '👁️' : '🙈' }}
          </span>
        </span>
        <button class="detail-link-btn" @click="goToCommissions">
          {{ $t('profile.commissionsLink') }} <span class="arrow">›</span>
        </button>
      </div>
      <div class="assets-main">
        <span class="label">{{ $t('profile.totalCommissions') }}</span>
        <div class="total-assets">
          {{ showBalances ? (user.isLoggedIn ? truncateDecimal(user.assets.total, 4) : '0.0000') : '••••••' }}
        </div>
      </div>
      <div class="assets-footer">
        <div class="withdrawable-box">
          <span class="sub-label">{{ $t('profile.withdrawable') }}</span>
          <span class="sub-val">
            {{ showBalances ? (user.isLoggedIn ? truncateDecimal(user.assets.withdrawable, 4) : '0.0000') : '••••••' }}
          </span>
        </div>
        <button class="withdraw-action-btn" @click="goToWithdraw">{{ $t('profile.withdraw') }}</button>
      </div>
    </div>

    <!-- Invitation Section -->
    <div v-if="user.isLoggedIn" class="invite-card-prominent">
      <div class="card-inner-glow"></div>
      <div class="invite-header">
        <div class="header-left">
          <span class="invite-badge">ZK-REFERRAL</span>
          <h3 class="invite-title">{{ $t('profile.inviteTitle') }}</h3>
        </div>
        <div class="invite-list-link" @click="$router.push('/profile/invites')">
          <span>{{ $t('profile.inviteList') }}</span>
          <span class="arrow">›</span>
        </div>
      </div>
      
      <div class="invite-main-wrap">
        <div class="invite-inputs">
          <!-- Invite Code -->
          <div class="invite-field">
            <span class="field-label">{{ $t('profile.inviteCodeLabel') }}</span>
            <div class="field-control">
              <span class="field-val">{{ currentInviteCode }}</span>
              <button class="field-copy-btn primary-copy-btn icon-only-btn" @click="copyCode" :title="$t('profile.copyCodeBtn')">
                <svg class="copy-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
            </div>
          </div>

          <!-- Invite Link -->
          <div class="invite-field">
            <span class="field-label">{{ $t('profile.inviteLinkLabel') }}</span>
            <div class="field-control link-control">
              <div class="link-display-box">
                {{ shareLink }}
              </div>
              <button class="field-copy-btn primary-copy-btn icon-only-btn" @click="copyLink" :title="$t('profile.copyLinkBtn')">
                <svg class="copy-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Menu List -->
    <div class="menu-list">
      <div class="menu-item" @click="$router.push('/profile/faq')">
        <div class="menu-left">
          <svg class="menu-svg-icon cyan-glow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <span class="menu-text">{{ $t('profile.faq') }}</span>
        </div>
        <svg class="chevron-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </div>
      <div class="menu-item" @click="$router.push('/profile/privacy')">
        <div class="menu-left">
          <svg class="menu-svg-icon cyan-glow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span class="menu-text">{{ $t('profile.privacy') }}</span>
        </div>
        <svg class="chevron-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </div>
      <div class="menu-item" @click="$router.push('/profile/bind-email')">
        <div class="menu-left">
          <svg class="menu-svg-icon cyan-glow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          <span class="menu-text">{{ $t('profile.bindEmail') }}</span>
        </div>
        <div class="menu-right-info">
          <span class="bind-status-text">{{ user.email ? maskedEmail : $t('profile.notBound') }}</span>
          <svg class="chevron-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </div>
      </div>
      <div class="menu-item" @click="showLanguagePicker = true">
        <div class="menu-left">
          <svg class="menu-svg-icon cyan-glow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
          <span class="menu-text">{{ $t('profile.language') }}</span>
        </div>
        <div class="menu-right-info">
          <span class="bind-status-text">{{ currentLangLabel }}</span>
          <svg class="chevron-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </div>
      </div>
      <div class="menu-item purge-item" @click="triggerPurge">
        <div class="menu-left">
          <svg class="menu-svg-icon hazard-glow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <span class="menu-text">{{ $t('profile.purgeData') }}</span>
        </div>
        <span class="menu-arrow text-danger">Clear</span>
      </div>
    </div>

    <!-- Bottom Logout -->
    <button v-if="user.isLoggedIn" class="logout-btn-bottom" @click="handleLogout">
      {{ $t('profile.logout') }}
    </button>

    <!-- Language Picker Overlay -->
    <div v-if="showLanguagePicker" class="picker-overlay" @click="showLanguagePicker = false">
      <div class="picker-sheet" @click.stop>
        <div class="picker-handle" />
        <div class="picker-header">
          <span class="picker-title">语言设置 / Language</span>
          <button class="picker-close" @click="showLanguagePicker = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div class="picker-list">
          <button
            v-for="loc in SUPPORT_LOCALES"
            :key="loc.code"
            class="picker-item"
            :class="{ 'is-active': loc.code === i18nLocale }"
            @click="changeLanguage(loc.code)"
          >
            <div class="lang-left-wrap">
              <div class="lang-avatar-badge" :class="{ 'is-active': loc.code === i18nLocale }">
                {{ loc.short }}
              </div>
              <div class="lang-names">
                <span class="lang-label">{{ loc.label }}</span>
                <span class="lang-subtitle">{{ locSubtitles[loc.code] }}</span>
              </div>
            </div>
            <div class="lang-radio" :class="{ 'is-active': loc.code === i18nLocale }">
              <svg v-if="loc.code === i18nLocale" class="radio-check-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { user, logout, getToken, applyProfileFromApi } from '@/utils/user.js'
import { fetchUserMe } from '@/utils/api/user.js'
import { buildShareLinkLocal } from '@/utils/guest.js'
import { truncateDecimal } from '@/utils/format.js'
import { showToast, showDialog } from 'vant'
import { SUPPORT_LOCALES, setLocale } from '@/locales'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const { t, locale: i18nLocale } = useI18n()
const showLanguagePicker = ref(false)

const locSubtitles = {
  'en': 'English',
  'zh-TW': 'Traditional Chinese',
  'ja': 'Japanese',
  'ko': 'Korean',
  'ru': 'Russian',
  'vi': 'Vietnamese'
}

const currentLangLabel = computed(() => {
  const code = i18nLocale.value
  const found = SUPPORT_LOCALES.find((l) => l.code === code)
  return found ? found.label : 'English'
})

const changeLanguage = (code) => {
  setLocale(code)
  showLanguagePicker.value = false
  const msg = {
    'zh-TW': '語言已切換',
    'en': 'Language changed',
    'ja': '言語が切り替えられました',
    'ko': '언어가 변경되었습니다',
    'ru': 'Язык изменен',
    'vi': 'Đã thay đổi ngôn ngữ'
  }[code] || 'Language changed'
  showToast(msg)
}

const showBalances = ref(localStorage.getItem('show_balances') !== 'false')
const toggleBalances = () => {
  showBalances.value = !showBalances.value
  localStorage.setItem('show_balances', showBalances.value)
  showToast(showBalances.value ? t('profile.showBalances') : t('profile.hideBalances'))
}

onMounted(async () => {
  if (!user.value.isLoggedIn || !getToken()) return
  try {
    const data = await fetchUserMe()
    applyProfileFromApi(data)
  } catch (err) {
    showToast(err?.msg || t('profile.loadFailed'))
  }
})

const levelLabel = computed(() => {
  const level = user.value.level || 'none'
  if (level === 'none') return ''
  return level
})

const currentInviteCode = computed(() => user.value.inviteCode || '—')

const shareLink = computed(() => {
  if (user.value.shareLink) return user.value.shareLink
  return buildShareLinkLocal(user.value.inviteCode) || '—'
})

// Masked account email for privacy
const maskedNickname = computed(() => {
  if (!user.value.isLoggedIn) return i18nLocale.value.startsWith('zh') ? '游客' : 'Guest'
  const name = user.value.nickname || 'Guest'
  if (name.includes('@')) {
    const parts = name.split('@')
    const start = parts[0].substring(0, Math.min(2, parts[0].length))
    const end = parts[0].substring(Math.max(0, parts[0].length - 2))
    return `${start}***${end}@${parts[1]}`
  }
  return name.length > 4 ? `${name.substring(0, 2)}***${name.slice(-2)}` : name
})

const maskedEmail = computed(() => {
  if (!user.value.email) return ''
  const parts = user.value.email.split('@')
  const start = parts[0].substring(0, Math.min(2, parts[0].length))
  const end = parts[0].substring(Math.max(0, parts[0].length - 2))
  return `${start}***${end}@${parts[1]}`
})

// Stealth ID
const stealthId = computed(() => {
  if (!user.value.isLoggedIn) return ''
  const idStr = user.value.id || '1000'
  return `0x${idStr.slice(-3)}${idStr.charAt(0)}...${idStr.slice(0, 3)}e9b`
})

const handleLogout = () => {
  logout()
  showToast(t('profile.loggedOut'))
}

const triggerPurge = () => {
  showToast({
    type: 'loading',
    message: t('profile.purging'),
    forbidClick: true,
    duration: 1500,
    onClose: () => {
      localStorage.clear()
      showToast(t('profile.purgeSuccess'))
      setTimeout(() => {
        window.location.reload()
      }, 500)
    }
  })
}

const goToWithdraw = () => {
  if (!user.value.isLoggedIn) {
    router.push('/login')
    return
  }
  router.push('/withdraw')
}

const goToCommissions = () => {
  if (!user.value.isLoggedIn) {
    router.push('/login')
    return
  }
  router.push('/profile/commissions')
}

const copyCode = () => {
  navigator.clipboard.writeText(currentInviteCode.value)
    .then(() => showToast(t('profile.codeCopied')))
    .catch(() => showToast(t('profile.copyFailed')))
}

const copyLink = () => {
  navigator.clipboard.writeText(shareLink.value)
    .then(() => {
      showToast(t('profile.linkCopied'))
    })
    .catch(() => showToast(t('profile.copyFailed')))
}
</script>

<style scoped lang="scss">
.profile-page {
  padding: 20px;
  padding-bottom: calc(var(--tab-bar-h, 76px) + 44px);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 4px;
  margin-bottom: 4px;
}

.page-main-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--text-primary);
  font-family: var(--font-main);
  letter-spacing: 1px;
  margin: 0;
  text-shadow: 0 0 10px rgba(16, 185, 129, 0.15);
}

.guest-welcome-card {
  position: relative;
  background: linear-gradient(135deg, rgba(30, 36, 48, 0.95), rgba(15, 18, 25, 0.95));
  border: 1px solid rgba(16, 185, 129, 0.15);
  box-shadow: 0 8px 32px rgba(16, 185, 129, 0.08);
  border-radius: 24px;
  padding: 24px;
  overflow: hidden;
  
  .card-inner-glow {
    position: absolute;
    top: -50%;
    right: -50%;
    width: 250px;
    height: 250px;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, transparent 70%);
    pointer-events: none;
    z-index: 0;
  }
}

.guest-card-content-vertical {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  
  .guest-card-title {
    font-size: 24px;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0 0 8px 0;
  }
  
  .guest-card-desc {
    font-size: 18px;
    color: var(--text-secondary);
    margin: 0 0 20px 0;
    line-height: 1.5;
  }
  
  .guest-register-btn-wide {
    width: 100%;
    height: 84px;
    background: var(--grad-btn);
    color: #041A12;
    border: none;
    border-radius: 18px;
    font-size: 24px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 20px rgba(16, 185, 129, 0.22);
    transition: all 0.2s;
    
    &:active {
      transform: scale(0.98);
      box-shadow: 0 2px 6px rgba(16, 185, 129, 0.25);
    }
  }
}

.profile-header {
  margin-top: 4px;
  margin-bottom: 4px;
}

.header-main-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
}

.user-info, .guest-info {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: 1;
  min-width: 0;
}

.avatar-wrap {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  padding: 2px;
  background: var(--grad-primary);
  flex-shrink: 0;
  
  .avatar {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid var(--bg-main);
  }
  
  .vip-badge {
    position: absolute;
    bottom: -4px;
    right: -4px;
    background: linear-gradient(90deg, #FFD700, #FFA500);
    color: #000;
    font-size: 12px;
    font-weight: bold;
    padding: 2px 6px;
    border-radius: 8px;
    border: 2px solid var(--bg-main);
  }
}

.user-details, .guest-details {
  flex: 1;
  min-width: 0;
}

.nickname {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
  word-break: break-all;
}

.uid {
  font-size: 14px;
  color: var(--text-secondary);
}

.welcome-text {
  font-size: 16px;
  color: var(--text-primary);
  font-weight: 600;
  margin-bottom: 8px;
}

.login-btn {
  background: var(--grad-btn);
  color: #041A12;
  border: none;
  padding: 28px 24px;
  border-radius: 18px;
  font-size: 24px;
  font-weight: 700;
  cursor: pointer;
}

/* Tor status indicator */
.tor-status-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(16, 185, 129, 0.05);
  border: 1px solid rgba(16, 185, 129, 0.15);
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-emerald);
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.05);
  flex-shrink: 0;

  .dot {
    width: 6px;
    height: 6px;
    background: var(--accent-emerald);
    border-radius: 50%;
    
    &.pulse {
      box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4);
      animation: pulse-green 2s infinite;
    }
  }
}

@keyframes pulse-green {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.5);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 6px rgba(16, 185, 129, 0);
  }
  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0);
  }
}

.assets-card {
  position: relative;
  background: linear-gradient(135deg, rgba(20, 26, 38, 0.95), rgba(10, 12, 18, 0.98));
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 24px;
  padding: 24px;
  box-shadow: 0 16px 40px rgba(16, 185, 129, 0.08), inset 0 0 20px rgba(16, 185, 129, 0.05);
  overflow: hidden;
  
  &::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    width: 200px;
    height: 200px;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, transparent 60%);
    transform: translate(30%, -30%);
    pointer-events: none;
  }
}

.assets-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;

  .card-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 16px;
    font-weight: 500;
    color: var(--text-secondary);
  }

  .eye-toggle {
    cursor: pointer;
    font-size: 16px;
    transition: transform 0.2s;
    user-select: none;
    
    &:active {
      transform: scale(0.85);
    }
  }

  .detail-link-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 16px;
    color: var(--accent-cyan);
    background: rgba(16, 185, 129, 0.06);
    border: 1px solid rgba(16, 185, 129, 0.1);
    padding: 6px 12px;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;

    &:active {
      background: rgba(16, 185, 129, 0.12);
    }

    .arrow {
      font-size: 16px;
      line-height: 1;
    }
  }
}

.assets-main {
  margin-bottom: 24px;

  .label {
    color: var(--text-tertiary);
    font-size: 14px;
    display: block;
    margin-bottom: 8px;
  }
  
  .total-assets {
    font-size: 38px;
    font-weight: 700;
    color: var(--text-primary);
    font-family: var(--font-main);
    line-height: 1;
  }
}

.assets-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.02);
  padding: 16px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.02);

  .withdrawable-box {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .sub-label {
      font-size: 14px;
      color: var(--text-tertiary);
    }

    .sub-val {
      font-size: 20px;
      color: var(--text-primary);
      font-weight: 600;
      font-family: var(--font-main);
    }
  }

  .withdraw-action-btn {
    background: var(--grad-primary);
    border: none;
    color: #000;
    padding: 4px 12px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.12);
    transition: all 0.2s;

    &:active {
      transform: scale(0.96);
      box-shadow: 0 2px 6px rgba(16, 185, 129, 0.15);
    }
  }
}

.invite-card-prominent {
  position: relative;
  background: var(--bg-card);
  border: 1px solid rgba(255, 255, 255, 0.04);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  border-radius: 24px;
  padding: 24px;
  overflow: hidden;
  
  .card-inner-glow {
    position: absolute;
    top: -50%;
    right: -50%;
    width: 200px;
    height: 200px;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.05) 0%, transparent 70%);
    pointer-events: none;
    z-index: 0;
  }
}

.invite-header {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;

  .header-left {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .invite-badge {
    font-size: 12px;
    font-weight: 700;
    color: var(--accent-cyan);
    background: rgba(16, 185, 129, 0.1);
    padding: 2px 8px;
    border-radius: 6px;
    width: fit-content;
    letter-spacing: 1px;
  }

  .invite-title {
    font-size: 20px;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .invite-mode-selector {
    display: flex;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 8px;
    padding: 2px;

    .mode-btn {
      background: transparent;
      border: none;
      color: var(--text-tertiary);
      font-size: 14px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s;

      &.active {
        background: rgba(16, 185, 129, 0.08);
        color: var(--accent-cyan);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
      }
    }
  }

  .invite-list-link {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 16px;
    color: var(--accent-cyan);
    background: rgba(16, 185, 129, 0.06);
    border: 1px solid rgba(16, 185, 129, 0.1);
    padding: 8px 14px;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    user-select: none;

    &:active {
      background: rgba(16, 185, 129, 0.12);
      transform: scale(0.95);
    }

    .arrow {
      font-size: 18px;
      line-height: 1;
    }
  }
}

.invite-main-wrap {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 20px;
}

.invite-inputs {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.invite-illustration-box {
  flex-shrink: 0;
  width: 100px;
  height: 100px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(16, 185, 129, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.02);
  border-radius: 20px;
  padding: 8px;
  box-shadow: inset 0 0 12px rgba(16, 185, 129, 0.04);
  
  .invite-illustration {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 16px rgba(16, 185, 129, 0.15));
  }
}

.invite-field {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .field-label {
    font-size: 14px;
    color: var(--text-secondary);
  }

  .field-control {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 14px;
    padding: 8px 8px 8px 16px;
    gap: 12px;

    &.link-control {
      padding: 6px 6px 6px 14px;
    }
  }

  .field-val {
    font-size: 18px;
    font-weight: 600;
    color: var(--text-primary);
    font-family: var(--font-main);
  }

  .link-display-box {
    flex: 1;
    font-size: 16px;
    color: var(--accent-cyan);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    font-family: var(--font-main);
    line-height: 1.3;
    min-width: 0;
  }

  .copy-svg {
    width: 14px;
    height: 14px;
    stroke: currentColor;
    display: inline-block;
    vertical-align: middle;
  }

  .field-copy-btn {
    background: rgba(255, 255, 255, 0.05);
    color: var(--text-primary);
    border: 1px solid rgba(255, 255, 255, 0.1);
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;

    &:active {
      background: rgba(255, 255, 255, 0.1);
      transform: scale(0.95);
    }

    &.primary-copy-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(16, 185, 129, 0.08);
      color: var(--accent-cyan);
      border: 1px solid rgba(16, 185, 129, 0.3);
      padding: 10px 16px;
      border-radius: 12px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 0 12px rgba(16, 185, 129, 0.05);

      &:hover {
        background: rgba(16, 185, 129, 0.16);
        border-color: rgba(16, 185, 129, 0.6);
        box-shadow: 0 0 20px rgba(16, 185, 129, 0.15);
        color: #fff;
      }

      &:active {
        box-shadow: 0 2px 6px rgba(16, 185, 129, 0.2);
        transform: scale(0.95);
      }
      
      &.icon-only-btn {
        padding: 0;
        width: 44px;
        height: 44px;
        justify-content: center;
        flex-shrink: 0;
        
        .copy-svg {
          width: 18px;
          height: 18px;
        }
      }
    }
  }
}

.invite-footer-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.03);
  
  .invite-list-link-clean {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    font-size: 16px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    
    &:active {
      color: var(--text-primary);
    }
    
    .arrow {
      font-size: 16px;
    }
  }
}

.menu-list {
  background: var(--bg-card);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.03);
  overflow: hidden;
}

.menu-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-sizing: border-box;
  min-height: 0;
  padding: 22px 24px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  
  &:last-child {
    border-bottom: none;
  }
  
  &:hover {
    background: rgba(16, 185, 129, 0.02);
    
    .chevron-arrow {
      transform: translateX(4px);
      color: var(--accent-cyan);
    }
  }
  
  .menu-left {
    display: flex;
    align-items: center;
    gap: 16px;
    
    .menu-svg-icon {
      width: 22px;
      height: 22px;
      stroke: var(--text-secondary);
      flex-shrink: 0;
      transition: all 0.2s;
      
      &.cyan-glow {
        color: var(--accent-cyan);
        filter: drop-shadow(0 0 4px rgba(16, 185, 129, 0.4));
      }
      
      &.hazard-glow {
        color: var(--accent-red);
        filter: drop-shadow(0 0 4px rgba(255, 51, 102, 0.4));
      }
    }
    
    .menu-text {
      font-size: 18px;
      color: var(--text-primary);
      font-weight: 500;
    }
  }
  
  .chevron-arrow {
    width: 20px;
    height: 20px;
    color: var(--text-tertiary);
    transition: all 0.2s;
  }
  
  .menu-arrow {
    font-size: 20px;
    color: var(--text-tertiary);
    
    &.text-danger {
      color: var(--accent-red);
      font-size: 14px;
      font-weight: bold;
      border: 1px solid rgba(255, 51, 102, 0.2);
      background: rgba(255, 51, 102, 0.05);
      padding: 4px 10px;
      border-radius: 6px;
    }
  }

  .menu-right-info {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .bind-status-text {
      font-size: 16px;
      color: var(--text-tertiary);
    }
    
    .chevron-arrow {
      width: 20px;
      height: 20px;
      color: var(--text-tertiary);
      transition: all 0.2s;
    }
    
    .menu-arrow {
      font-size: 20px;
      color: var(--text-tertiary);
      margin: 0;
    }
  }
  
  &.purge-item:active {
    background: rgba(255, 51, 102, 0.05);
  }
}

.logout-btn-bottom {
  margin-top: 24px;
  width: 100%;
  min-height: var(--touch-min, 44px);
  padding: 16px;
  background: rgba(255, 51, 102, 0.03);
  color: var(--text-secondary);
  border: 1px solid rgba(255, 51, 102, 0.15);
  border-radius: 16px;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  
  &:hover {
    background: rgba(255, 51, 102, 0.08);
    border-color: rgba(255, 51, 102, 0.4);
    color: var(--accent-red);
    box-shadow: 0 0 16px rgba(255, 51, 102, 0.1);
  }
  
  &:active {
    transform: scale(0.98);
  }
}

/* Language Picker Overlay Styles */
.picker-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.picker-sheet {
  background: rgba(10, 12, 18, 0.95);
  backdrop-filter: blur(40px);
  -webkit-backdrop-filter: blur(40px);
  border-top: 1.5px solid rgba(16, 185, 129, 0.25);
  border-radius: 32px 32px 0 0;
  padding: 0 0 40px;
  width: 100%;
  max-width: 480px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -16px 40px rgba(16, 185, 129, 0.1);
  animation: slideUpElastic 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes slideUpElastic {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.picker-handle {
  width: 50px;
  height: 5px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 3px;
  margin: 14px auto 10px;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.03);
}

.picker-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  display: block;
}

.picker-close {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  cursor: pointer;
  padding: 8px;
  margin-right: -4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  border-radius: 50%;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    color: var(--text-primary);
    transform: scale(1.05);
  }
}

.picker-list {
  max-height: 60vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 8px 0;
  &::-webkit-scrollbar { display: none; }
}

.picker-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  width: 100%;
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  border-bottom: 1px solid rgba(255, 255, 255, 0.02);
  position: relative;
  
  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 3px;
    height: 0;
    background: var(--accent-cyan);
    box-shadow: 0 0 8px var(--accent-cyan);
    transition: height 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  }
  
  &:hover {
    background: rgba(255, 255, 255, 0.01);
  }
  
  &:active {
    background: rgba(255, 255, 255, 0.02);
  }
  
  &:last-child {
    border-bottom: none;
  }
  
  &.is-active {
    background: rgba(16, 185, 129, 0.03);
    
    &::before {
      height: 60%;
    }
  }

  .lang-left-wrap {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .lang-avatar-badge {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    color: var(--text-secondary);
    font-size: 14px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
    
    &.is-active {
      background: rgba(16, 185, 129, 0.08);
      border-color: rgba(16, 185, 129, 0.3);
      color: var(--accent-cyan);
      box-shadow: 0 0 10px rgba(16, 185, 129, 0.15);
    }
  }

  .lang-names {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .lang-label {
    font-size: 18px;
    color: var(--text-primary);
    font-weight: 500;
    transition: color 0.2s;
  }
  
  &.is-active .lang-label {
    color: var(--accent-cyan);
    font-weight: 600;
  }

  .lang-subtitle {
    font-size: 14px;
    color: var(--text-tertiary);
  }

    .lang-radio {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 1.5px solid rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      color: transparent;
      
      &.is-active {
        border-color: var(--accent-cyan);
        color: var(--accent-cyan);
        box-shadow: 0 0 8px rgba(16, 185, 129, 0.2);
      }
      
      .radio-check-svg {
        width: 11px;
        height: 11px;
      }
    }
  }

@media (max-width: 576px) {
  .profile-page {
    padding: 4.26vw;
    padding-bottom: calc(var(--tab-bar-h, 76px) + 6.4vw);
    gap: 4.26vw;
  }

  .nickname {
    font-size: 3.73vw;
  }

  .uid {
    font-size: 2.93vw;
  }

  .tor-status-badge {
    font-size: 2.66vw;
    padding: 0.8vw 2.13vw;
  }

  .assets-card {
    padding: 4.26vw;

    .assets-header {
      margin-bottom: 4.26vw;

      .card-title {
        font-size: 3.2vw;
      }

      .detail-link-btn {
        font-size: 2.93vw;
        padding: 1.06vw 2.66vw;
        border-radius: 2.66vw;
      }
    }

    .assets-main {
      margin-bottom: 4.26vw;

      .label {
        font-size: 2.93vw;
        margin-bottom: 1.6vw;
      }

      .total-assets {
        font-size: 6.4vw;
      }
    }

    .assets-footer {
      padding: 3.2vw;
      border-radius: 3.2vw;

      .withdrawable-box {
        .sub-label {
          font-size: 2.93vw;
        }

        .sub-val {
          font-size: 3.73vw;
        }
      }

      .withdraw-action-btn {
        padding: 1vw 2.6vw;
        font-size: 2.8vw;
        border-radius: 2.2vw;
      }
    }
  }

  .invite-card-prominent {
    padding: 4.26vw;

    .invite-header {
      margin-bottom: 4.26vw;

      .invite-badge {
        font-size: 2.4vw;
        padding: 0.26vw 1.6vw;
      }

      .invite-title {
        font-size: 4vw;
      }

      .invite-list-link {
        font-size: 2.93vw;
        padding: 1.6vw 3.2vw;
        border-radius: 2.66vw;

        .arrow {
          font-size: 3.46vw;
        }
      }
    }
  }

  .invite-main-wrap {
    flex-direction: column-reverse;
    gap: 4.26vw;
    align-items: center;
  }

  .invite-inputs {
    width: 100%;
    gap: 3.2vw;
  }

  .invite-illustration-box {
    width: 21.33vw;
    height: 21.33vw;
    padding: 1.6vw;
    border-radius: 4.26vw;
  }

  .invite-field {
    gap: 1.6vw;

    .field-label {
      font-size: 2.93vw;
    }

    .field-control {
      padding: 1.6vw 1.6vw 1.6vw 3.2vw;
      border-radius: 3.2vw;
      gap: 2.13vw;

      &.link-control {
        padding: 1.06vw 1.06vw 1.06vw 2.66vw;
      }
    }

    .field-val {
      font-size: 3.73vw;
    }

    .link-display-box {
      font-size: 2.93vw;
      line-height: 1.25;
      white-space: nowrap;
      text-overflow: ellipsis;
      overflow: hidden;
      max-height: none;
    }

    .field-copy-btn.primary-copy-btn {
      padding: 1.6vw 2.66vw;
      font-size: 2.93vw;
      border-radius: 2.66vw;
      gap: 1.06vw;

      .copy-svg {
        width: 3.2vw;
        height: 3.2vw;
      }
      
      &.icon-only-btn {
        padding: 0;
        width: 9.6vw;
        height: 9.6vw;
        border-radius: 2.13vw;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        
        .copy-svg {
          width: 4.8vw;
          height: 4.8vw;
        }
      }
    }
  }

  .menu-item {
    min-height: 0;
    padding: 2.4cqw 4.26cqw;

    .menu-left {
      gap: 3.2vw;

      .menu-svg-icon {
        width: 4.8vw;
        height: 4.8vw;
      }

      .menu-text {
        font-size: 3.46vw;
      }
    }

    .chevron-arrow {
      width: 4.8vw;
      height: 4.8vw;
    }

    .menu-arrow {
      &.text-danger {
        font-size: 2.66vw;
        padding: 0.53vw 1.6vw;
        border-radius: 1.06vw;
      }
    }

    .menu-right-info {
      gap: 1.6vw;

      .bind-status-text {
        font-size: 2.93vw;
      }

      .chevron-arrow {
        width: 4.8vw;
        height: 4.8vw;
      }
    }
  }

  .logout-btn-bottom {
    margin-top: 4.26vw;
    padding: 3.2vw;
    font-size: 3.46vw;
    border-radius: 3.2vw;
  }
}
</style>
