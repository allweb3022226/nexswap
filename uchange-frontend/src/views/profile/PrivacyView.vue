<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="title">{{ isChinese ? '隐私协议' : 'Privacy Policy' }}</div>
      <div class="right-placeholder"></div>
    </div>

    <div class="privacy-container">
      <!-- Cyber Privacy Dashboard Header -->
      <div class="privacy-cyber-banner">
        <div class="banner-glow"></div>
        <div class="banner-content">
          <span class="shield-icon">🛡️</span>
          <h2 class="banner-title">{{ isChinese ? '零知识与数学层面的隐私保护' : 'Zero-Knowledge & Mathematical Privacy' }}</h2>
          <p class="banner-desc">
            {{ isChinese ? 'Uchange 承诺不保留任何可能暴露您真实身份或交易路径的链上与端侧指纹。' : 'Uchange commits to zero retention of on-chain and terminal fingerprints that could reveal your identity or swap paths.' }}
          </p>
        </div>
      </div>

      <!-- Privacy Document Sections -->
      <div class="policy-sections">
        <div v-for="(section, idx) in policies" :key="idx" class="policy-card">
          <div class="card-header">
            <span class="card-num">0{{ idx + 1 }}</span>
            <h3 class="card-title">{{ section.title }}</h3>
          </div>
          <div class="card-body">
            <p class="para-text" v-for="(p, pIdx) in section.paragraphs" :key="pIdx">{{ p }}</p>
          </div>
        </div>
      </div>

      <!-- Legal footer -->
      <div class="policy-footer">
        <span class="version-tag">{{ isChinese ? '生效版本：v2.4.1' : 'Effective Version: v2.4.1' }}</span>
        <p class="disclaimer">
          {{ isChinese ? '通过使用 Uchange，即代表您理解并同意本协议下关于数学算法和去中心化主权的一切条款。' : 'By using Uchange, you acknowledge and agree to all terms regarding mathematical algorithms and decentralized sovereignty.' }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()

const isChinese = computed(() => {
  return locale.value.startsWith('zh')
})

const policies = computed(() => {
  const zh = isChinese.value
  return [
    {
      title: zh ? '1. 绝对无日志政策 (Zero-Logs Policy)' : '1. Absolute Zero-Logs Policy',
      paragraphs: zh ? [
        '我们坚决奉行无日志政策。平台后台服务器绝不记录、搜集或存储您的任何访问 IP 地址、设备代理指纹（Browser User-Agent）、物理地理位置或特定会话的元数据。',
        '匿名兑换模式下，无需注册任何传统账户，亦不需要提交任何 KYC（身份验证）个人证件，最大程度避免中心化数据库泄露导致的用户资产和隐私受损。'
      ] : [
        'We enforce a strict Zero-Logs policy. Our backend servers do not log, harvest, or persist any of your source IP addresses, browser user-agents, physical locations, or session-specific metadata.',
        'In the anonymous exchange mode, no centralized account registration or KYC verification documents are required, preventing data leakage risks associated with centralized registries.'
      ]
    },
    {
      title: zh ? '2. 强单向哈希隐藏 (SHA-256 Anonymization)' : '2. Strong SHA-256 Anonymization',
      paragraphs: zh ? [
        '为了在用户需要重要交易通知和返佣结算时提供保障，您在平台绑定的电子邮箱信息在提交时将立即在客户端侧进行加盐并执行 SHA-256 不可逆哈希脱敏。',
        '我们仅在数据库中保存脱敏后的哈希结果以供唯一性校验。由于哈希算法在数学层面的单向不可逆性，任何第三方（包括本平台管理员）均无法通过数据库中的密文逆向还原出您的真实邮箱明文。'
      ] : [
        'To facilitate transactional notifications and referral commission audits without compromising identity, any registered email addresses undergo client-side salting and one-way cryptographic SHA-256 hashing prior to submission.',
        'We only retain hashed strings for database lookup. Due to the mathematically irreversible nature of hashing, no entity (including platform administrators) can reverse-engineer or reveal your plain-text email.'
      ]
    },
    {
      title: zh ? '3. 洋葱路由与流量隔离 (Onion Routing & Isolation)' : '3. Onion Routing & Traffic Isolation',
      paragraphs: zh ? [
        'Uchange 系统的所有网络数据传输接口默认通过多节点洋葱路由协议（类似于 Tor 网络）进行混淆与中继分发。',
        '这种网络级隔离技术能够使您到我们中继节点之间的网络路由呈现随机化，彻底防范任何中间人网络节点监听、流量关联分析或针对充值动作的物理时间戳追踪。'
      ] : [
        'All client-server communications are obfuscated and relayed via a multi-hop Onion Routing framework (similar to the Tor network).',
        'This network-level isolation randomizes the connection paths between your terminal and our relay nodes, preventing network-snooping middlemen from associating packet metrics or executing time-based transaction correlation attacks.'
      ]
    },
    {
      title: zh ? '4. 端侧主权与物理数据销毁 (Client Sovereignty & Purge)' : '4. Client Sovereignty & Data Destruction',
      paragraphs: zh ? [
        '根据“去中心化自主权”原则，您的本地状态、会话秘钥及充值流水缓存完全保存在您自己的设备端。',
        '当您在安全菜单中执行“清除数据”时，平台将调用浏览器底层的物理覆盖写机制，覆盖并擦除 LocalStorage、SessionStorage 以及 Service Worker 离线缓存，确保即使设备遭遇物理级分析或丢失，亦无任何以往痕迹残留。'
      ] : [
        'Adhering to the principle of "self-sovereign data", your local credentials, session keys, and order caches reside exclusively on your local terminal.',
        'When you select the "Purge Data" option, the client executes an overwrite cycle, completely erasing all LocalStorage, SessionStorage, and Service Worker offline storage. This ensures no forensic traces are extractable even if the device is lost or physically compromised.'
      ]
    }
  ]
})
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

.privacy-container {
  flex: 1;
  padding: 6.4vw;
  display: flex;
  flex-direction: column;
  gap: 6.4vw;
  overflow-y: auto;
  padding-bottom: 26.6vw;
}

.privacy-cyber-banner {
  position: relative;
  background: linear-gradient(135deg, rgba(20, 24, 32, 0.9), rgba(15, 18, 25, 0.95));
  border: 1px solid rgba(16, 185, 129, 0.15);
  box-shadow: 0 2.13vw 8.53vw rgba(16, 185, 129, 0.06);
  border-radius: 6.4vw;
  padding: 6.4vw;
  overflow: hidden;
  
  .banner-glow {
    position: absolute;
    top: -50%;
    right: -50%;
    width: 53.3vw;
    height: 53.3vw;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.12) 0%, transparent 70%);
    pointer-events: none;
  }
  
  .banner-content {
    display: flex;
    flex-direction: column;
    gap: 2.13vw;
  }
  
  .shield-icon {
    font-size: 8.53vw;
    margin-bottom: 1.06vw;
  }
  
  .banner-title {
    margin: 0;
    font-size: 4.8vw;
    font-weight: 700;
    color: var(--text-primary);
    line-height: 1.4;
  }
  
  .banner-desc {
    margin: 0;
    font-size: 3.46vw;
    color: var(--text-secondary);
    line-height: 1.5;
  }
}

.policy-sections {
  display: flex;
  flex-direction: column;
  gap: 4.26vw;
}

.policy-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 5.33vw;
  padding: 6.4vw;
  transition: all 0.3s;
  
  &:hover {
    border-color: rgba(16, 185, 129, 0.15);
    box-shadow: 0 2.13vw 6.4vw rgba(0, 0, 0, 0.15);
  }
  
  .card-header {
    display: flex;
    align-items: center;
    gap: 3.2vw;
    margin-bottom: 3.73vw;
    
    .card-num {
      font-size: 3.46vw;
      font-weight: 700;
      color: var(--accent-cyan);
      background: rgba(16, 185, 129, 0.08);
      padding: 0.53vw 2.13vw;
      border-radius: 1.6vw;
      border: 1px solid rgba(16, 185, 129, 0.15);
    }
    
    .card-title {
      margin: 0;
      font-size: 4.26vw;
      font-weight: 600;
      color: var(--text-primary);
    }
  }
  
  .card-body {
    display: flex;
    flex-direction: column;
    gap: 2.66vw;
    
    .para-text {
      margin: 0;
      font-size: 3.73vw;
      color: var(--text-secondary);
      line-height: 1.6;
      text-align: justify;
    }
  }
}

.policy-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2.66vw;
  padding: 4.26vw 0;
  border-top: 1px solid var(--border-light);
  margin-top: 3.2vw;
  
  .version-tag {
    font-size: 3.2vw;
    color: var(--text-tertiary);
    background: rgba(255, 255, 255, 0.03);
    padding: 0.53vw 2.66vw;
    border-radius: 5.33vw;
    border: 1px solid rgba(255, 255, 255, 0.05);
  }
  
  .disclaimer {
    margin: 0;
    font-size: 3.2vw;
    color: var(--text-tertiary);
    line-height: 1.5;
  }
}
</style>
