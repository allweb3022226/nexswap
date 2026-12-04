<template>
  <div class="page sub-page">
    <div class="top-section">
      <div class="sub-header">
        <button class="back-btn" @click="$router.back()">‹</button>
        <div class="title">{{ t('profile.fundDetails') }}</div>
        <div class="right-placeholder"></div>
      </div>

      <div class="fund-tabs">
        <button
          class="fund-tab"
          :class="{ active: activeTab === 'commission' }"
          @click="switchTab('commission')"
        >
          {{ t('profile.commissionDetails') }}
        </button>
        <button
          class="fund-tab"
          :class="{ active: activeTab === 'withdraw' }"
          @click="switchTab('withdraw')"
        >
          {{ t('profile.withdrawalDetails') }}
        </button>
      </div>
    </div>

    <div class="list-container">
      <div v-if="loading" class="empty-state">
        <span class="empty-text">{{ t('common.loading') }}</span>
      </div>

      <template v-else-if="activeTab === 'commission'">
        <div v-if="commissions.length === 0" class="empty-state">
          <span class="empty-icon">📭</span>
          <span class="empty-text">{{ t('profile.noCommissions') }}</span>
        </div>
        <div v-else class="record-list">
          <div v-for="item in commissions" :key="item.id" class="record-item">
            <div class="record-left">
              <div class="record-title">{{ commissionTypeLabel(item.module, item.type) }}</div>
              <div class="record-time">{{ item.time }}</div>
            </div>
            <div class="record-right is-positive">
              +{{ item.amount }} USDT
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <div v-if="withdrawals.length === 0" class="empty-state">
          <span class="empty-icon">📭</span>
          <span class="empty-text">{{ t('profile.noWithdrawals') }}</span>
        </div>
        <div v-else class="record-list">
          <div v-for="item in withdrawals" :key="item.id" class="record-item withdraw-item">
            <div class="record-main">
              <div class="record-header">
                <div class="record-title">
                  {{ t('profile.withdrawLabel') }}
                  <span class="status-tag" :class="`status-${item.status}`">{{ withdrawStatusLabel(item.status) }}</span>
                </div>
                <div class="record-right">
                  -{{ item.amount }} {{ item.currency || 'USDT' }}
                </div>
              </div>
              <div class="record-time">{{ item.time }}</div>
              <div v-if="item.address || item.txHash" class="meta-group">
                <div v-if="item.address" class="meta-row">
                  <span class="meta-label">{{ t('profile.addressShort') }}</span>
                  <span class="meta-value" :title="item.address">{{ shortAddress(item.address) }}</span>
                </div>
                <div v-if="item.txHash" class="meta-row">
                  <span class="meta-label">{{ t('profile.txShort') }}</span>
                  <span class="meta-value" :title="item.txHash">{{ shortAddress(item.txHash) }}</span>
                  <button type="button" class="copy-btn" @click="copyText(item.txHash)">{{ t('common.copy') }}</button>
                </div>
              </div>
              <div v-if="item.rejectReason" class="record-sub reject">
                {{ t('profile.withdrawReason', { reason: rejectReasonLabel(item.rejectReason) }) }}
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { fetchFundRecords, fetchWithdrawRecords } from '@/utils/api/user.js'
import { shortAddress } from '@/utils/format.js'
import { showToast } from 'vant'
import { useI18n } from 'vue-i18n'

const { t, te } = useI18n()
const activeTab = ref('commission')
const loading = ref(false)
const commissions = ref([])
const withdrawals = ref([])

function withdrawStatusLabel(status) {
  const key = `profile.withdrawStatus.${status}`
  return te(key) ? t(key) : status
}

function commissionTypeLabel(module, fallback) {
  const key = `profile.commissionType.${module}`
  if (module && te(key)) return t(key)
  const legacyMap = {
    '分销佣金': 'two_tier',
    '极差佣金': 'differential',
    '分享奖励': 'two_tier',
    '代理奖励': 'differential',
    '其他': 'other',
    'Referral Reward': 'two_tier',
    'Agent Reward': 'differential',
    Other: 'other',
  }
  const mapped = legacyMap[fallback]
  if (mapped && te(`profile.commissionType.${mapped}`)) {
    return t(`profile.commissionType.${mapped}`)
  }
  return fallback || t('profile.commissionType.other')
}

function rejectReasonLabel(reason) {
  if (!reason) return ''
  if (reason === 'On-chain transfer failed' || reason === '链上转账失败') {
    return t('profile.rejectReason.onChainFailed')
  }
  return reason
}

async function copyText(text) {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    showToast({ message: t('common.copied'), position: 'bottom' })
  } catch {
    showToast({ message: t('profile.copyFailed'), position: 'bottom' })
  }
}

async function loadCommissions() {
  const data = await fetchFundRecords()
  commissions.value = data.list || []
}

async function loadWithdrawals() {
  const data = await fetchWithdrawRecords()
  withdrawals.value = data.list || []
}

async function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loading.value = true
  try {
    if (tab === 'commission') {
      await loadCommissions()
    } else {
      await loadWithdrawals()
    }
  } catch (err) {
    showToast(err?.msg || t('profile.loadFailed'))
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  loading.value = true
  try {
    await loadCommissions()
  } catch (err) {
    showToast(err?.msg || t('profile.loadFailed'))
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.sub-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  box-sizing: border-box;
}

.top-section {
  flex-shrink: 0;
  background: var(--bg-main);
  border-bottom: 1px solid var(--border-light);
}

.sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3.2vw 4.26vw 2.13vw;
  background: var(--bg-main);

  .back-btn {
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 7.46vw;
    line-height: 1;
    padding: 0;
    width: 8.53vw;
    height: 8.53vw;
    display: flex;
    align-items: center;
    cursor: pointer;
  }

  .title {
    font-size: 4.53vw;
    font-weight: 600;
    color: var(--text-primary);
  }

  .right-placeholder {
    width: 8.53vw;
  }
}

.fund-tabs {
  display: flex;
  gap: 2.66vw;
  padding: 1.06vw 4.26vw 3.2vw;
  background: var(--bg-main);

  .fund-tab {
    flex: 1;
    padding: 2.66vw 3.2vw;
    border: 1px solid var(--border-light);
    border-radius: 2.66vw;
    background: var(--bg-card);
    color: var(--text-secondary);
    font-size: 3.73vw;
    font-weight: 500;
    line-height: 1.2;
    cursor: pointer;
    transition: border-color 0.2s, background 0.2s, color 0.2s;

    &.active {
      color: var(--accent-emerald);
      border-color: rgba(16, 185, 129, 0.45);
      background: rgba(16, 185, 129, 0.08);
      font-weight: 600;
    }
  }
}

.list-container {
  flex: 1;
  min-height: 0;
  padding: 4.26vw;
  overflow-y: auto;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 21.33vw 5.33vw;
  gap: 3.2vw;

  .empty-icon {
    font-size: 12.8vw;
    opacity: 0.5;
  }

  .empty-text {
    color: var(--text-secondary);
    font-size: 3.73vw;
  }
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 4.26vw;
}

.record-item {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 3.2vw;
  padding: 4.26vw;
  display: flex;
  justify-content: space-between;
  align-items: center;

  &.withdraw-item {
    align-items: stretch;
    padding: 3.2vw;

    .record-main {
      gap: 1.06vw;
    }

    .record-header {
      align-items: center;
      gap: 2.13vw;
    }

    .record-title {
      font-size: 3.73vw;
    }

    .record-time {
      font-size: 2.93vw;
      line-height: 1.2;
    }

    .record-right {
      font-size: 3.73vw;
      line-height: 1.2;
    }

    .meta-group {
      display: flex;
      flex-direction: column;
      gap: 0.53vw;
      margin-top: 0.53vw;
    }

    .meta-row {
      gap: 1.6vw;
      font-size: 2.93vw;
      line-height: 1.2;

      .meta-label {
        min-width: 7vw;
      }

      .copy-btn {
        font-size: 2.66vw;
        padding: 0.27vw 2.13vw;
        border-radius: 1.06vw;
      }
    }

    .record-sub.reject {
      font-size: 2.93vw;
      line-height: 1.3;
      margin-top: 0.53vw;
    }
  }

  .record-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2.13vw;
  }

  .record-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 3.2vw;
  }

  .record-left {
    display: flex;
    flex-direction: column;
    gap: 1.6vw;
    min-width: 0;
    flex: 1;
    padding-right: 3.2vw;

    .record-title {
      display: flex;
      align-items: center;
      gap: 2.13vw;
      font-size: 4vw;
      color: var(--text-primary);
      font-weight: 500;
    }

    .record-time {
      font-size: 3.2vw;
      color: var(--text-tertiary);
    }

    .record-sub {
      font-size: 3.2vw;
      color: var(--text-secondary);
      word-break: break-all;

      &.reject {
        color: #ef4444;
      }
    }
  }

  .meta-row {
    display: flex;
    align-items: center;
    gap: 2.13vw;
    min-width: 0;
    font-size: 3.2vw;
    line-height: 1.4;

    .meta-label {
      flex-shrink: 0;
      color: var(--text-tertiary);
      min-width: 8vw;
    }

    .meta-value {
      flex: 1;
      min-width: 0;
      color: var(--text-secondary);
      font-family: var(--font-main);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .copy-btn {
      flex-shrink: 0;
      border: none;
      background: rgba(16, 185, 129, 0.1);
      color: var(--accent-cyan);
      font-size: 2.93vw;
      font-weight: 600;
      padding: 1.06vw 2.66vw;
      border-radius: 1.6vw;
      cursor: pointer;
      line-height: 1.2;

      &:active {
        opacity: 0.7;
      }
    }
  }

  .record-right {
    font-size: 4.26vw;
    font-weight: bold;
    color: var(--text-primary);
    font-family: var(--font-main);
    flex-shrink: 0;

    &.is-positive {
      color: var(--accent-emerald);
    }
  }
}

.status-tag {
  font-size: 2.66vw;
  font-weight: 500;
  padding: 0.27vw 1.6vw;
  border-radius: 999vw;
  background: var(--bg-main);
  color: var(--text-secondary);

  &.status-pending {
    color: #f59e0b;
    background: rgba(245, 158, 11, 0.12);
  }

  &.status-approved {
    color: #3b82f6;
    background: rgba(59, 130, 246, 0.12);
  }

  &.status-paid {
    color: var(--accent-emerald);
    background: rgba(16, 185, 129, 0.12);
  }

  &.status-rejected {
    color: #ef4444;
    background: rgba(239, 68, 68, 0.12);
  }
}
</style>
