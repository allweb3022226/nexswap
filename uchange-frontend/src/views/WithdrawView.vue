<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="title">{{ t('profile.withdrawTitle') }}</div>
      <div class="right-placeholder"></div>
    </div>

    <div class="withdraw-container">
      <div class="asset-balance">
        <div class="balance-label">{{ t('profile.withdrawableBalance') }}</div>
        <div class="balance-val">{{ truncateDecimal(user.assets.withdrawable, 4) }} <span class="unit">USDT</span></div>
      </div>

      <div class="withdraw-form">
        <div class="form-group">
          <label class="form-label">{{ t('profile.withdrawNetwork') }}</label>
          <div class="network-select">
            <span class="network-name">BSC</span>
            <span class="network-arrow">▾</span>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('profile.withdrawAddressLabel') }}</label>
          <div class="input-wrap">
            <input type="text" v-model="address" :placeholder="t('profile.withdrawAddressPlaceholder')" class="custom-input" />
            <button type="button" class="paste-action-btn" @click="pasteAddress">{{ t('common.paste') }}</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('profile.withdrawAmountLabel') }}</label>
          <div class="input-wrap">
            <input type="number" v-model="amount" :placeholder="t('profile.withdrawAmountPlaceholder')" class="custom-input amount-input" />
            <div class="input-right">
              <span class="unit-text">USDT</span>
              <button class="max-btn" @click="setMax">{{ t('profile.all') }}</button>
            </div>
          </div>
          <div class="fee-hint">{{ t('profile.networkFee', { fee: '1.00' }) }}</div>
        </div>

        <div class="summary-box">
          <div class="summary-item">
            <span>{{ t('profile.actualReceiveLabel') }}</span>
            <span class="receive-val">{{ actualReceive }} USDT</span>
          </div>
        </div>

        <button class="submit-btn" :class="{ disabled: !isValid || submitting }" @click="handleWithdraw">
          {{ t('profile.confirmWithdraw') }}
        </button>
      </div>
      
      <div class="tips-box">
        <div class="tips-title">{{ t('profile.tipsTitle') }}</div>
        <ul class="tips-list">
          <li>{{ t('profile.tip1') }}</li>
          <li>{{ t('profile.tip2') }}</li>
          <li>{{ t('profile.tip3') }}</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { user, applyProfileFromApi, getToken } from '@/utils/user.js'
import { fetchUserMe, submitWithdraw } from '@/utils/api/user.js'
import { truncateDecimal } from '@/utils/format.js'
import { showToast, showLoadingToast, closeToast } from 'vant'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const { t } = useI18n()
const address = ref('')
const amount = ref('')
const submitting = ref(false)
const fee = 1.00
const MIN_WITHDRAW_AMOUNT = 2
const WITHDRAW_NETWORK = 'BSC'

function isBscAddress(addr) {
  return /^0x[a-fA-F0-9]{40}$/.test(String(addr || '').trim())
}

const setMax = () => {
  amount.value = truncateDecimal(user.value.assets.withdrawable, 4)
}

const pasteAddress = async () => {
  try {
    const text = await navigator.clipboard.readText()
    address.value = text
  } catch {
    showToast({ message: t('common.clipboardUnavailable'), position: 'bottom' })
  }
}

const actualReceive = computed(() => {
  const val = Number(amount.value) || 0
  const receive = val - fee
  return receive > 0 ? receive.toFixed(2) : '0.00'
})

const isValid = computed(() => {
  const val = Number(amount.value) || 0
  return (
    isBscAddress(address.value)
    && val >= MIN_WITHDRAW_AMOUNT
    && val <= user.value.assets.withdrawable
  )
})

onMounted(async () => {
  if (!user.value.isLoggedIn || !getToken()) return
  try {
    const data = await fetchUserMe()
    applyProfileFromApi(data)
  } catch {
    /* 余额展示沿用本地缓存 */
  }
})

const handleWithdraw = async () => {
  if (!isValid.value || submitting.value) return

  if (!getToken()) {
    router.push('/login')
    return
  }

  submitting.value = true
  showLoadingToast({ message: t('profile.submitting'), forbidClick: true, duration: 0 })

  try {
    await submitWithdraw({
      amount: Number(amount.value),
      network: WITHDRAW_NETWORK,
      address: address.value.trim(),
    })
    closeToast()
    showToast({ type: 'success', message: t('profile.submitted') })

    try {
      const data = await fetchUserMe()
      applyProfileFromApi(data)
    } catch {
      /* 提现已成功，刷新失败不影响返回 */
    }

    router.back()
  } catch (err) {
    closeToast()
    showToast({ message: err?.msg || t('profile.withdrawFailed') })
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.sub-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--bg-main);
}

.sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4.26vw 5.33vw;
  background: var(--bg-main);
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--border-light);
  
  .back-btn {
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 8.53vw;
    line-height: 1;
    padding: 0;
    width: 8.53vw;
    text-align: left;
    cursor: pointer;
  }
  
  .title {
    font-size: 4.8vw;
    font-weight: 600;
    color: var(--text-primary);
  }
  
  .right-placeholder {
    width: 8.53vw;
  }
}

.withdraw-container {
  flex: 1;
  padding: 5.33vw;
  overflow-y: auto;
}

.asset-balance {
  margin-bottom: 6.4vw;
  
  .balance-label {
    font-size: 3.73vw;
    color: var(--text-secondary);
    margin-bottom: 2.13vw;
  }
  
  .balance-val {
    font-size: 8.53vw;
    font-weight: bold;
    color: var(--text-primary);
    font-family: var(--font-main);
    
    .unit {
      font-size: 4.26vw;
      color: var(--text-tertiary);
    }
  }
}

.withdraw-form {
  margin-bottom: 6.4vw;
}

.form-group {
  margin-bottom: 5.33vw;
  
  .form-label {
    display: block;
    font-size: 3.46vw;
    color: var(--text-primary);
    margin-bottom: 2.66vw;
    font-weight: 500;
  }
}

.network-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-input);
  border: 1px solid var(--border-light);
  border-radius: 3.2vw;
  padding: 0 4.26vw;
  height: 12.8vw;
  
  .network-name {
    font-size: 4vw;
    color: var(--text-primary);
    font-weight: 500;
  }
  
  .network-arrow {
    color: var(--text-tertiary);
  }
}

.input-wrap {
  display: flex;
  align-items: center;
  background: var(--bg-input);
  border: 1px solid var(--border-light);
  border-radius: 3.2vw;
  padding: 0 4.26vw;
  height: 12.8vw;
  
  &:focus-within {
    border-color: var(--accent-cyan);
  }
  
  .custom-input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 4vw;
    outline: none;
    width: 100%;
    
    &::placeholder {
      color: var(--text-tertiary);
    }
    
    &.amount-input {
      font-family: var(--font-main);
      font-size: 4.8vw;
    }
  }
  
  .paste-action-btn {
    background: transparent;
    border: none;
    color: var(--accent-cyan);
    font-size: 3.73vw;
    font-weight: 600;
    padding: 0;
    cursor: pointer;
    flex-shrink: 0;
    &:active {
      opacity: 0.7;
    }
  }
  
  .input-right {
    display: flex;
    align-items: center;
    gap: 3.2vw;
    
    .unit-text {
      font-size: 3.73vw;
      color: var(--text-primary);
      font-weight: 500;
    }
    
    .max-btn {
      background: transparent;
      border: none;
      color: var(--accent-cyan);
      font-size: 3.73vw;
      font-weight: 600;
      padding: 0;
      cursor: pointer;
    }
  }
}

.fee-hint {
  font-size: 3.2vw;
  color: var(--text-tertiary);
  margin-top: 2.13vw;
  text-align: right;
}

.summary-box {
  margin-top: 6.4vw;
  margin-bottom: 6.4vw;
  padding-top: 5.33vw;
  border-top: 1px dashed var(--border-light);
  
  .summary-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 4vw;
    color: var(--text-secondary);
    
    .receive-val {
      font-size: 5.33vw;
      font-weight: bold;
      color: var(--accent-emerald);
      font-family: var(--font-main);
    }
  }
}

.submit-btn {
  width: 100%;
  height: 13.33vw;
  background: var(--grad-btn);
  color: #fff;
  border: none;
  border-radius: 3.2vw;
  font-size: 4.26vw;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1.06vw 4.26vw rgba(16, 185, 129, 0.3);
  transition: opacity 0.3s;
  
  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }
}

.tips-box {
  background: transparent;
  padding: 0;
  margin-top: 6.4vw;
  
  .tips-title {
    font-size: 3.73vw;
    font-weight: 500;
    color: var(--text-secondary);
    margin-bottom: 3.2vw;
  }
  
  .tips-list {
    list-style: none;
    padding: 0;
    margin: 0;
    
    li {
      font-size: 3.2vw;
      color: var(--text-tertiary);
      line-height: 1.6;
      margin-bottom: 2.13vw;
      
      &:last-child {
        margin-bottom: 0;
      }
    }
  }
}
</style>
