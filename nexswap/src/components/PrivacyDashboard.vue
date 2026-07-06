<template>
  <div class="market-strip tagline-strip">
    <div class="tagline-banner privacy-dashboard">
      <div class="dash-header">
        <div class="dash-dots">
          <span class="dot red"></span>
          <span class="dot yellow"></span>
          <span class="dot green"></span>
        </div>
        <div class="dash-title">UCHANGE PRIVACY ENGINE</div>
        <div class="dash-status blink">ACTIVE</div>
      </div>
      <div class="carousel-container large-carousel">
        <div class="carousel-item text-item">
          <div class="features-grid">
            <div class="feature-col">
              <svg class="cyber-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12h20"/><path d="M16 12L15 4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2l-1 8"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/><path d="M11 16h2"/>
              </svg>
              <span class="f-title">{{ $t('swap.taglineAnonymous') }}</span>
            </div>
            <div class="feature-col">
              <svg class="cyber-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>
              </svg>
              <span class="f-title">{{ $t('swap.taglineEfficient') }}</span>
            </div>
            <div class="feature-col">
              <svg class="cyber-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4.9 19.1C3.1 17.3 2 14.8 2 12c0-2.8 1.1-5.3 2.9-7.1"/><path d="M8.4 15.6C7.5 14.7 7 13.4 7 12c0-1.4.5-2.7 1.4-3.6"/><path d="M12 12h.01"/><path d="M15.6 8.4c.9.9 1.4 2.2 1.4 3.6 0 1.4-.5 2.7-1.4 3.6"/><path d="M19.1 4.9C20.9 6.7 22 9.2 22 12c0 2.8-1.1 5.3-2.9 7.1"/><line x1="2" y1="2" x2="22" y2="22"/>
              </svg>
              <span class="f-title">{{ $t('swap.taglineAntiTrack') }}</span>
            </div>
          </div>
        </div>
        <div class="carousel-item scene-item terminal-mode">
          <div class="term-row step-1">> Intercepting trace routing...</div>
          <div class="term-row step-2">> Target: <span class="trace-addr">0x71C840aB5F984a96...df97A2E9B97aE</span></div>
          <div class="term-row step-3">> <span class="cmd-text">root: kill_trace --wipe-all</span><span class="cursor">_</span></div>
          <div class="term-row step-4">[ CONNECTION SEVERED . SECURED ]</div>
        </div>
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
.market-strip.tagline-strip {
  width: 100%;
  margin-bottom: 16px;
  box-sizing: border-box;
}
.tagline-banner {
  width: 100%;
}
.privacy-dashboard {
  padding: 0 !important;
  background: #0d1117 !important;
  border-radius: 6px !important;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(0, 255, 170, 0.2) !important;
  border: none !important;
  overflow: hidden;
}
.dash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: rgba(0, 255, 170, 0.05);
  border-bottom: 1px solid rgba(0, 255, 170, 0.15);
  font-family: 'Courier New', Courier, monospace;
}
.dash-dots {
  display: flex;
  gap: 6px;
}
.dash-dots .dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.dot.red { background: #ff5f56; }
.dot.yellow { background: #ffbd2e; }
.dot.green { background: #27c93f; }

.dash-title {
  font-size: 13px;
  color: var(--accent-emerald);
  letter-spacing: 1.5px;
  font-weight: bold;
}
.dash-status {
  font-size: 11px;
  color: #00ffaa;
  padding: 2px 6px;
  border: 1px solid rgba(0, 255, 170, 0.4);
  border-radius: 3px;
  background: rgba(0, 255, 170, 0.1);
}
.blink {
  animation: fast-blink 2s infinite;
}
@keyframes fast-blink {
  0%, 48% { opacity: 1; }
  50%, 100% { opacity: 0.3; }
}

.carousel-container {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.large-carousel {
  height: 110px;
}

.carousel-item {
  position: absolute;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.features-grid {
  display: flex;
  width: 100%;
  justify-content: space-around;
  align-items: center;
  height: 100%;
  padding: 0 20px;
}
.feature-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.cyber-icon {
  width: 28px;
  height: 28px;
  color: var(--accent-cyan);
  filter: drop-shadow(0 0 8px rgba(0, 240, 255, 0.6));
  transition: all 0.3s ease;
}
.feature-col:hover .cyber-icon {
  transform: scale(1.1);
  color: #00ffaa;
  filter: drop-shadow(0 0 12px rgba(0, 255, 170, 0.8));
}
.f-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  text-shadow: 0 0 10px rgba(0, 240, 255, 0.2);
  letter-spacing: 1px;
}

.terminal-mode {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
  padding: 0 32px;
  font-family: 'Courier New', Courier, monospace;
  font-size: 14px;
  gap: 8px;
}
.term-row {
  opacity: 0;
  width: 100%;
  text-align: left;
}

.text-item {
  animation: fade-text 6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
.scene-item {
  animation: fade-scene 6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes fade-text {
  0%, 40% { opacity: 1; transform: translateY(0); }
  45%, 50% { opacity: 0; transform: translateY(-15px); }
  50.1%, 92% { opacity: 0; transform: translateY(15px); }
  96%, 100% { opacity: 1; transform: translateY(0); }
}
@keyframes fade-scene {
  0%, 40% { opacity: 0; transform: translateY(15px); }
  45%, 50% { opacity: 1; transform: translateY(0); }
  50.1%, 92% { opacity: 1; transform: translateY(0); }
  96%, 100% { opacity: 0; transform: translateY(-15px); }
}

.step-1 { animation: term-row-1 6s infinite; color: var(--text-secondary); }
.step-2 { animation: term-row-2 6s infinite; color: var(--text-secondary); }
.step-3 { animation: term-row-3 6s infinite; color: var(--accent-cyan); font-weight: bold; }
.step-4 { animation: term-row-4 6s infinite; color: #00ffaa; font-weight: bold; }

@keyframes term-row-1 {
  0%, 45% { opacity: 0; }
  46%, 95% { opacity: 1; }
  96%, 100% { opacity: 0; }
}
@keyframes term-row-2 {
  0%, 52% { opacity: 0; }
  53%, 95% { opacity: 1; }
  96%, 100% { opacity: 0; }
}
@keyframes term-row-3 {
  0%, 60% { opacity: 0; }
  61%, 95% { opacity: 1; }
  96%, 100% { opacity: 0; }
}
@keyframes term-row-4 {
  0%, 75% { opacity: 0; }
  76%, 95% { opacity: 1; text-shadow: 0 0 8px rgba(0,255,170,0.5); }
  96%, 100% { opacity: 0; }
}

.trace-addr {
  color: #ff4d4f;
  display: inline-block;
  animation: addr-glitch 6s infinite;
}
@keyframes addr-glitch {
  0%, 68% { transform: translate(0); color: #ff4d4f; }
  69% { transform: translate(-2px, 1px); color: #00ffaa; }
  70% { transform: translate(2px, -1px); color: #0ff; }
  71% { transform: translate(-1px, 2px); color: #f0f; }
  72% { transform: translate(1px, -2px); color: #ff4d4f; }
  73% { transform: translate(0); color: rgba(255,255,255,0.2); text-decoration: line-through; }
  74%, 100% { color: rgba(255,255,255,0.2); text-decoration: line-through; }
}

.cmd-text {
  display: inline-block;
  overflow: hidden;
  white-space: nowrap;
  vertical-align: bottom;
  animation: type-cmd 6s infinite steps(25, end);
}
@keyframes type-cmd {
  0%, 60% { max-width: 0; }
  68%, 100% { max-width: 280px; }
}
.cursor {
  animation: blink 0.5s infinite;
  display: inline-block;
  vertical-align: bottom;
}
@keyframes blink {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}
</style>
