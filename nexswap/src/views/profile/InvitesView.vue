<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="title">{{ $t('profile.inviteList') }}</div>
      <div class="right-placeholder"></div>
    </div>

    <div class="invite-stats">
      <div class="stat-text">
        {{ $t('profile.sharedUsers') }}：<span class="stat-val">{{ totalInvites }}</span>
      </div>
    </div>

    <div class="list-container">
      <div v-if="invites.length === 0" class="empty-state">
        <span class="empty-icon">👥</span>
        <span class="empty-text">{{ $t('profile.noInvites') }}</span>
      </div>
      
      <div v-else class="record-list">
        <div v-for="user in invites" :key="user.id" class="record-item">
          <div class="user-meta">
            <div class="user-avatar">
              <span class="avatar-text">{{ user.name.charAt(0) }}</span>
            </div>
            <div class="user-name">{{ user.name }}</div>
          </div>
          <div class="user-time">
            {{ user.time }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { fetchDirectReferrals } from '@/utils/api/user.js'
import { showToast } from 'vant'

const totalInvites = ref(0)
const invites = ref([])

onMounted(async () => {
  try {
    const data = await fetchDirectReferrals()
    totalInvites.value = data.total || 0
    invites.value = data.list || []
  } catch (err) {
    showToast(err?.msg || '加载邀请列表失败')
  }
})
</script>

<style scoped lang="scss">
.sub-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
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

.invite-stats {
  display: flex;
  padding: 5.33vw;
  background: transparent;
  border-bottom: 1px solid var(--border-light);
  
  .stat-text {
    font-size: 4.26vw;
    color: var(--text-secondary);
    font-weight: 500;
    
    .stat-val {
      font-size: 5.87vw;
      font-weight: bold;
      color: var(--accent-cyan);
      margin-left: 1.5vw;
      font-family: var(--font-main);
    }
  }
}

.list-container {
  flex: 1;
  padding: 5.33vw;
  overflow-y: auto;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 21.33vw;
  gap: 4.26vw;
  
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
  gap: 0;
}

.record-item {
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--border-light);
  padding: 4.26vw 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3.2vw;
  
  .user-meta {
    display: flex;
    align-items: center;
    gap: 3.2vw;
    flex: 1;
    min-width: 0;
    
    .user-avatar {
      width: 6.4vw;
      height: 6.4vw;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--border-light);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      
      .avatar-text {
        color: var(--text-secondary);
        font-size: 2.93vw;
        font-weight: 600;
        text-transform: uppercase;
        line-height: 1;
      }
    }
    
    .user-name {
      font-size: 4vw;
      color: var(--text-primary);
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  
  .user-time {
    flex-shrink: 0;
    font-size: 3.2vw;
    color: var(--text-secondary);
    background: transparent;
    padding: 0;
    border-radius: 0;
    border: none;
    white-space: nowrap;
  }
}
</style>
