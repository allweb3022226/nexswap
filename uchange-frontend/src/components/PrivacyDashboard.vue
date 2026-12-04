<template>
  <div class="privacy-wrap">
    <div class="privacy-card">
      <div class="dash-header">
        <div class="dash-left">
          <div class="dash-dots">
            <span class="dot red" />
            <span class="dot yellow" />
            <span class="dot green" />
          </div>
          <span class="dash-title">{{ $t('swap.privacyEngineTitle') }}</span>
        </div>
        <div class="dash-status">
          <span class="status-dot" />
          <span class="status-text">{{ $t('swap.privacyRunning') }}</span>
        </div>
      </div>

      <div class="term-body">
        <div class="term-line term-line--primary">
          <span class="term-prompt">&gt;</span>
          <span>{{ $t('swap.privacyLine1') }}</span>
          <span class="cursor">_</span>
        </div>
        <div class="term-line term-line--target">
          <span class="term-prompt">&gt;</span>
          <span class="term-label">{{ $t('swap.privacyTarget') }}</span>
        </div>
        <div class="term-addr-line">{{ currentHash }}</div>
      </div>
    </div>
  </div>
</template>

<script>
const SAMPLE_HASHES = [
  '0xbEf7ad4fbFd4CbC8...105c8FaeAaF3',
  '0x71C840aB5F984a96...df97A2E9B97aE',
  '0x94a2E1F0c8bD73A2...4e19C0b821D4F',
]

export default {
  name: 'PrivacyDashboard',
  data() {
    return {
      hashIndex: 0,
      timer: null,
    }
  },
  computed: {
    currentHash() {
      return SAMPLE_HASHES[this.hashIndex]
    },
  },
  mounted() {
    this.timer = setInterval(() => {
      this.hashIndex = (this.hashIndex + 1) % SAMPLE_HASHES.length
    }, 3500)
  },
  beforeUnmount() {
    clearInterval(this.timer)
  },
}
</script>

<style scoped>
.privacy-wrap {
  width: 100%;
  margin-bottom: 22px;
  box-sizing: border-box;
}

.privacy-card {
  background: var(--bg-card);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border-light);
  border-radius: 24px;
  padding: 24px 26px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

.dash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.dash-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.dash-dots {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;
}

.dot {
  width: 15px;
  height: 15px;
  border-radius: 50%;
}
.dot.red { background: #FF5F56; }
.dot.yellow { background: #FFBD2E; }
.dot.green { background: #10B981; }

.dash-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-secondary);
  letter-spacing: 0.8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dash-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 16px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.28);
  flex-shrink: 0;
}

.status-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--accent-emerald);
  box-shadow: 0 0 6px rgba(16, 185, 129, 0.75);
  animation: pulse-dot 2s infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}

.status-text {
  font-size: 18px;
  font-weight: 600;
  color: var(--accent-emerald);
  line-height: 1;
}

.term-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.term-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.term-prompt {
  color: var(--text-tertiary);
  font-weight: 600;
  flex-shrink: 0;
}

.term-line--primary {
  color: var(--accent-emerald);
  font-weight: 500;
}

.cursor {
  display: inline-block;
  color: var(--accent-emerald);
  animation: blink-cur 1s steps(1) infinite;
}

@keyframes blink-cur {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}

.term-line--target {
  color: var(--text-secondary);
}

.term-label {
  color: var(--text-secondary);
  flex-shrink: 0;
}

.term-addr-line {
  padding-left: 22px;
  font-size: 20px;
  color: var(--accent-emerald);
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
