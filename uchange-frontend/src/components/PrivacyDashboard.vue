<template>
  <div class="privacy-strip">
    <div class="privacy-pill">
      <div class="pill-left">
        <span class="shield-dot" />
        <span class="pill-title">UCHANGE PRIVACY</span>
      </div>
      <div class="pill-tags">
        <span class="pill-tag">{{ $t('swap.taglineAnonymous') }}</span>
        <span class="pill-sep">·</span>
        <span class="pill-tag">{{ $t('swap.taglineEfficient') }}</span>
        <span class="pill-sep">·</span>
        <span class="pill-tag">{{ $t('swap.taglineAntiTrack') }}</span>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'PrivacyDashboard'
}
</script>

<style scoped>
.privacy-strip {
  width: 100%;
  margin-bottom: 14px;
  box-sizing: border-box;
}

.privacy-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  background: rgba(19, 23, 29, 0.86);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(16, 185, 129, 0.16);
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.22);
}

.pill-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.shield-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-emerald);
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.65);
  animation: pulse-dot 2.4s infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.9); }
}

.pill-title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.8px;
  color: var(--accent-emerald);
}

.pill-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.pill-tag {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  white-space: nowrap;
}

.pill-sep {
  font-size: 14px;
  color: var(--text-tertiary);
  user-select: none;
}
</style>
