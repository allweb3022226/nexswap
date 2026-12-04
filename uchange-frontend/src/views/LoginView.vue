<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="right-placeholder"></div>
    </div>

    <div class="login-container">
      <div class="brand-header">
        <img src="/logo.svg?v=3" alt="Logo" class="logo" />
        <h1 class="brand-name">Uchange</h1>
        <p class="brand-desc">开启您的数字资产交易之旅</p>
      </div>

      <div class="form-card">
        <div class="tabs">
          <button class="tab" :class="{ active: activeTab === 'login' }" @click="activeTab = 'login'">
            登录
          </button>
          <button class="tab" :class="{ active: activeTab === 'register' }" @click="activeTab = 'register'">
            注册
          </button>
        </div>

        <div v-if="activeTab === 'login'">
          <div class="form-group">
            <label class="form-label">用户名</label>
            <div class="input-wrap">
              <span class="input-icon">👤</span>
              <input
                type="text"
                v-model="account"
                placeholder="请输入用户名"
                class="custom-input"
                autocomplete="username"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">密码</label>
            <div class="input-wrap">
              <span class="input-icon">🔒</span>
              <input
                type="password"
                v-model="password"
                placeholder="请输入密码"
                class="custom-input"
                autocomplete="current-password"
              />
            </div>
          </div>

          <button
            class="submit-btn"
            :class="{ disabled: !isLoginValid || submitting }"
            @click="handleLogin"
          >
            立即登录
          </button>
        </div>

        <div v-else>
          <div class="form-group">
            <label class="form-label">用户名</label>
            <div class="input-wrap">
              <span class="input-icon">👤</span>
              <input
                type="text"
                v-model="regUsername"
                placeholder="至少 3 个字符"
                class="custom-input"
                autocomplete="username"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">密码</label>
            <div class="input-wrap">
              <span class="input-icon">🔒</span>
              <input
                type="password"
                v-model="regPassword"
                placeholder="至少 6 位密码"
                class="custom-input"
                autocomplete="new-password"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">邀请码 (选填)</label>
            <div class="input-wrap">
              <span class="input-icon">🔗</span>
              <input
                type="text"
                v-model="regInviteCode"
                placeholder="请输入邀请码"
                class="custom-input"
              />
            </div>
          </div>

          <button
            class="submit-btn"
            :class="{ disabled: !isRegisterValid || submitting }"
            @click="handleRegister"
          >
            立即注册
          </button>
        </div>

        <div class="form-footer">
          <span>操作即代表您同意 <a>用户协议</a> 和 <a>隐私政策</a></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { setAuthSession } from '@/utils/user.js'
import { register, loginApi } from '@/utils/api/auth.js'
import { getGuestId, getPendingRef } from '@/utils/guest.js'
import { showToast, showLoadingToast, closeToast } from 'vant'

const router = useRouter()
const activeTab = ref('login')
const submitting = ref(false)

const account = ref('')
const password = ref('')

const regUsername = ref('')
const regPassword = ref('')
const regInviteCode = ref('')
/** 进入页面时邀请码初始值（含 URL 预填），用于区分「未改码转正」与「改码新注册」 */
const initialInviteCode = ref('')

onMounted(() => {
  const pendingRef = getPendingRef()
  if (pendingRef) {
    regInviteCode.value = pendingRef
  }
  initialInviteCode.value = regInviteCode.value.trim().toUpperCase()
})

const isLoginValid = computed(() => {
  return account.value.trim().length > 0 && password.value.length >= 6
})

const isRegisterValid = computed(() => {
  return regUsername.value.trim().length >= 3 && regPassword.value.length >= 6
})

const handleLogin = async () => {
  if (!isLoginValid.value || submitting.value) return

  submitting.value = true
  showLoadingToast({ message: '登录中...', forbidClick: true, duration: 0 })

  try {
    const data = await loginApi({
      username: account.value.trim(),
      password: password.value,
    })
    setAuthSession({
      id: data.id,
      username: data.username,
      token: data.token,
    })
    closeToast()
    showToast('登录成功')
    router.replace('/profile')
  } catch (err) {
    closeToast()
    showToast(err?.msg || '登录失败')
  } finally {
    submitting.value = false
  }
}

const handleRegister = async () => {
  if (!isRegisterValid.value || submitting.value) return

  submitting.value = true
  showLoadingToast({ message: '注册中...', forbidClick: true, duration: 0 })

  const username = regUsername.value.trim()
  const pwd = regPassword.value
  const currentRef = regInviteCode.value.trim()
  const userChangedInvite = currentRef.toUpperCase() !== initialInviteCode.value
  const ref = userChangedInvite
    ? (currentRef || undefined)
    : (currentRef || getPendingRef() || undefined)
  // 仅用户改码时走新注册；预填未改仍传 guest_id 走游客转正
  const guest_id = userChangedInvite ? undefined : (getGuestId() || undefined)

  try {
    const regData = await register({
      username,
      password: pwd,
      ref,
      guest_id,
    })

    const loginData = await loginApi({ username, password: pwd })

    setAuthSession({
      id: loginData.id || regData.id,
      username: loginData.username || regData.username,
      token: loginData.token,
      inviteCode: regData.inviteCode,
    })

    closeToast()
    showToast('注册成功')
    router.replace('/profile')
  } catch (err) {
    closeToast()
    showToast(err?.msg || '注册失败')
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
  background-image: 
    radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.05) 0%, transparent 50%),
    radial-gradient(circle at 100% 100%, rgba(16, 185, 129, 0.05) 0%, transparent 50%);
}

.sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4.26vw 5.33vw;
  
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
}

.login-container {
  flex: 1;
  padding: 5.33vw 6.4vw;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.brand-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 6.4vw;
  
  .logo {
    width: 17.06vw;
    height: 17.06vw;
    margin-bottom: 3.2vw;
    filter: drop-shadow(0 0 3.2vw rgba(16, 185, 129, 0.5));
  }
  
  .brand-name {
    font-size: 6.93vw;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0 0 1.6vw 0;
    font-family: var(--font-main);
    letter-spacing: 1vw;
  }
  
  .brand-desc {
    font-size: 3.73vw;
    color: var(--text-secondary);
    margin: 0;
  }
}

.form-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 5.33vw;
  padding: 7.46vw 5.33vw;
  box-shadow: 0 2.13vw 8.53vw rgba(0, 0, 0, 0.2);
}

.tabs {
  display: flex;
  gap: 6.4vw;
  margin-bottom: 6.4vw;
  border-bottom: 0.26vw solid rgba(255, 255, 255, 0.04);
  
  .tab {
    font-size: 5.33vw;
    font-weight: 600;
    color: var(--text-tertiary);
    padding-bottom: 2.13vw;
    background: transparent;
    border: none;
    cursor: pointer;
    position: relative;
    padding-left: 0;
    padding-right: 0;
    transition: color 0.3s;
    
    &.active {
      color: var(--text-primary);
      
      &::after {
        content: '';
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 1.06vw;
        background: var(--grad-primary);
        border-radius: 0.53vw;
        box-shadow: 0 0 2.13vw var(--accent-cyan);
      }
    }
  }
}

.form-group {
  margin-bottom: 5.33vw;
  
  .form-label {
    display: block;
    font-size: 3.46vw;
    color: var(--text-secondary);
    margin-bottom: 2.13vw;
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
  transition: border-color 0.3s;
  
  &:focus-within {
    border-color: var(--accent-cyan);
  }
  
  .input-icon {
    font-size: 4.8vw;
    margin-right: 3.2vw;
    opacity: 0.7;
    flex-shrink: 0;
  }
  
  .custom-input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 4.26vw;
    outline: none;
    width: 100%;
    min-width: 0; // Fixes flex size layout overflow
    
    &::placeholder {
      color: var(--text-tertiary);
      font-size: 3.73vw;
    }
  }
}

.submit-btn {
  width: 100%;
  height: 12.8vw;
  background: var(--grad-btn);
  color: #fff;
  border: none;
  border-radius: 3.2vw;
  font-size: 4.26vw;
  font-weight: 600;
  margin-top: 2.13vw;
  cursor: pointer;
  box-shadow: 0 1.06vw 4.26vw rgba(16, 185, 129, 0.3);
  transition: opacity 0.3s;
  
  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }
}

.form-footer {
  margin-top: 5.33vw;
  text-align: center;
  font-size: 3.2vw;
  color: var(--text-tertiary);
  
  a {
    color: var(--accent-cyan);
    text-decoration: none;
  }
}
</style>
