<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="title">绑定邮箱</div>
      <div class="right-placeholder"></div>
    </div>

    <div class="bind-container">
      <div class="status-card" v-if="user.email">
        <span class="status-icon">🛡️</span>
        <div class="status-text-group">
          <div class="status-title">当前已绑定邮箱</div>
          <div class="status-val">{{ maskedEmail }}</div>
        </div>
      </div>

      <div class="form-card">
        <h2 class="form-title">{{ user.email ? '更换绑定邮箱' : '绑定新邮箱' }}</h2>
        <p class="form-desc">邮箱将用于安全验证、找回密码及重要交易通知。</p>

        <div class="form-group">
          <label class="form-label">邮箱地址</label>
          <div class="input-wrap">
            <span class="input-icon">✉️</span>
            <input type="email" v-model="email" placeholder="请输入您的邮箱地址" class="custom-input" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">邮箱验证码</label>
          <div class="input-wrap code-wrap">
            <span class="input-icon">🔒</span>
            <input type="text" v-model="code" placeholder="请输入验证码" class="custom-input code-input" />
            <button class="send-code-btn" :disabled="countdown > 0 || !email" @click="sendCode">
              {{ countdown > 0 ? `${countdown}s` : '获取验证码' }}
            </button>
          </div>
        </div>

        <button class="submit-btn" :class="{ disabled: !isValid }" @click="handleBind">
          确认绑定
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { user } from '@/utils/user.js'
import { showToast } from 'vant'

const router = useRouter()
const email = ref('')
const code = ref('')
const countdown = ref(0)
let timer = null

const maskedEmail = computed(() => {
  if (!user.value.email) return ''
  const parts = user.value.email.split('@')
  const start = parts[0].substring(0, Math.min(2, parts[0].length))
  const end = parts[0].substring(Math.max(0, parts[0].length - 2))
  return `${start}***${end}@${parts[1]}`
})

const isValid = computed(() => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email.value) && code.value.trim().length >= 4
})

const sendCode = () => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email.value)) {
    showToast('请输入正确的邮箱格式')
    return
  }

  showToast({
    type: 'loading',
    message: '发送中...',
    duration: 500,
    onClose: () => {
      showToast('验证码已发送')
      countdown.value = 60
      timer = setInterval(() => {
        if (countdown.value > 0) {
          countdown.value--
        } else {
          clearInterval(timer)
          countdown.value = 0
        }
      }, 1000)
    }
  })
}

const handleBind = () => {
  if (!isValid.value) return

  showToast({
    type: 'loading',
    message: '绑定中...',
    forbidClick: true,
    duration: 1000,
    onClose: () => {
      user.value.email = email.value
      if (!user.value.nickname || user.value.nickname === '游客' || user.value.nickname === 'Guest' || user.value.nickname === 'CryptoMaster') {
        user.value.nickname = email.value.split('@')[0]
      }
      showToast('绑定成功')
      router.replace('/profile')
    }
  })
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
    radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.04) 0%, transparent 50%),
    radial-gradient(circle at 100% 100%, rgba(16, 185, 129, 0.04) 0%, transparent 50%);
}

.sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4.26vw 5.33vw;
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

.bind-container {
  flex: 1;
  padding: 6.4vw;
  display: flex;
  flex-direction: column;
  gap: 5.33vw;
}

.status-card {
  display: flex;
  align-items: center;
  gap: 4.26vw;
  background: rgba(16, 185, 129, 0.04);
  border: 1px solid rgba(16, 185, 129, 0.1);
  padding: 4.26vw 5.33vw;
  border-radius: 4.26vw;
  
  .status-icon {
    font-size: 6.4vw;
  }
  
  .status-text-group {
    display: flex;
    flex-direction: column;
    gap: 1.06vw;
  }
  
  .status-title {
    font-size: 3.2vw;
    color: var(--text-secondary);
  }
  
  .status-val {
    font-size: 4.26vw;
    font-weight: 600;
    color: var(--accent-cyan);
    font-family: var(--font-main);
  }
}

.form-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 5.33vw;
  padding: 7.46vw 5.33vw;
  box-shadow: 0 2.13vw 8.53vw rgba(0, 0, 0, 0.2);
  
  .form-title {
    font-size: 4.8vw;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 2.13vw 0;
  }
  
  .form-desc {
    font-size: 3.46vw;
    color: var(--text-secondary);
    margin: 0 0 6.4vw 0;
    line-height: 1.5;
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
    min-width: 0; // Solves layout width limit / overlaps
    
    &::placeholder {
      color: var(--text-tertiary);
      font-size: 3.73vw;
    }
  }

  &.code-wrap {
    padding-right: 2.13vw;
  }
}

.send-code-btn {
  background: rgba(16, 185, 129, 0.08);
  color: var(--accent-cyan);
  border: 1px solid rgba(16, 185, 129, 0.15);
  padding: 1.6vw 3.73vw;
  border-radius: 2.13vw;
  font-size: 3.46vw;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
  flex-shrink: 0; // Prevents the button from being compressed
  
  &:disabled {
    background: rgba(255, 255, 255, 0.03);
    color: var(--text-tertiary);
    border-color: rgba(255, 255, 255, 0.05);
    cursor: not-allowed;
  }

  &:not(:disabled):active {
    background: rgba(16, 185, 129, 0.15);
    transform: scale(0.96);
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
  margin-top: 3.2vw;
  cursor: pointer;
  box-shadow: 0 1.06vw 4.26vw rgba(16, 185, 129, 0.3);
  transition: opacity 0.3s;
  
  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }
}
</style>
