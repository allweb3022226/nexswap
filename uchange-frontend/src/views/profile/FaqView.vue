<template>
  <div class="page sub-page">
    <div class="sub-header">
      <button class="back-btn" @click="$router.back()">‹</button>
      <div class="title">{{ t('profile.faq') || '常见问答' }}</div>
      <div class="right-placeholder"></div>
    </div>

    <div class="faq-container">
      <!-- Cyber Search Bar -->
      <div class="search-wrap">
        <input 
          type="text" 
          v-model="searchQuery" 
          :placeholder="isChinese ? '搜索您遇到的问题...' : 'Search questions...'" 
          class="cyber-search-input" 
        />
        <span class="search-icon">🔍</span>
      </div>

      <!-- Categories Filter Tabs -->
      <div class="category-tabs">
        <button 
          v-for="cat in categories" 
          :key="cat.id" 
          :class="['category-tab', { active: activeCategory === cat.id }]"
          @click="activeCategory = cat.id"
        >
          <span class="tab-emoji">{{ cat.emoji }}</span>
          <span class="tab-label">{{ isChinese ? cat.labelZh : cat.labelEn }}</span>
        </button>
      </div>

      <!-- FAQ Accordion List -->
      <div class="faq-list" v-if="filteredFaqs.length > 0">
        <div 
          v-for="(faq, idx) in filteredFaqs" 
          :key="idx" 
          class="faq-item" 
          :class="{ open: expandedIdx === idx }"
        >
          <div class="faq-question-row" @click="toggleExpand(idx)">
            <div class="q-content">
              <span class="q-prefix">Q</span>
              <span class="q-text">{{ faq.question }}</span>
            </div>
            <span class="q-arrow-icon">▾</span>
          </div>
          
          <div class="faq-answer-wrapper" :style="{ maxHeight: expandedIdx === idx ? '300px' : '0' }">
            <div class="faq-answer-inner">
              <div class="a-prefix">A</div>
              <p class="a-text">{{ faq.answer }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div class="empty-state" v-else>
        <span class="empty-icon">📂</span>
        <div class="empty-text">{{ isChinese ? '未找到相关问答' : 'No results found' }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

const isChinese = computed(() => {
  return locale.value.startsWith('zh')
})

const searchQuery = ref('')
const activeCategory = ref('all')
const expandedIdx = ref(null)

const toggleExpand = (idx) => {
  expandedIdx.value = expandedIdx.value === idx ? null : idx
}

const categories = [
  { id: 'all', emoji: '🔍', labelZh: '全部', labelEn: 'All' },
  { id: 'security', emoji: '🛡️', labelZh: '隐私安全', labelEn: 'Security' },
  { id: 'trading', emoji: '⇄', labelZh: '交易网络', labelEn: 'Trading' },
  { id: 'referral', emoji: '💰', labelZh: '账户返佣', labelEn: 'Referrals' }
]

const allFaqs = computed(() => {
  const zh = isChinese.value
  return [
    {
      category: 'security',
      question: zh ? 'Uchange 如何保障我的交易完全匿名？' : 'How does Uchange ensure complete transaction anonymity?',
      answer: zh 
        ? '平台采用洋葱路由 (Tor) 传输加密机制，在传输层剥离并丢弃您的 IP 地址与设备指纹。同时，我们结合零知识证明 (ZKP) 匿名混淆与去中心化中继路由技术，确保交易从发起、链上确认到代币划转全链路均无法被关联或追踪。'
        : 'We utilize an Onion Routing (Tor) network wrapper to mask your origin IP address and browser fingerprints. Additionally, we integrate Zero-Knowledge Proof (ZKP) obfuscation and decentralized relay routing to make the entire trade lifecycle untraceable and decoupled from your real-world identity.'
    },
    {
      category: 'security',
      question: zh ? '平台会记录我的敏感数据或交易日志吗？' : 'Does the platform record my sensitive data or transaction logs?',
      answer: zh
        ? '我们执行绝对的“零日志 (No-Logs)”和“不收集”政策。在默认兑换模式下，不需要传统的 KYC 实名认证。所有临时会话数据（包括生成的存款地址及临时汇率数据）仅保存在内存中，随用随关。若您注册了账户，邮箱信息也会经过不可逆单向哈希混淆，且支持“物理清除数据”彻底擦除本地指纹。'
        : 'We enforce a strict No-Logs policy. In our default swap mode, no KYC registration is required. All session parameters exist strictly in ephemeral memory. For registered accounts, emails are hashed using one-way cryptographic algorithms, and you can invoke the Physical Purge feature to destroy all device traces instantly.'
    },
    {
      category: 'security',
      question: zh ? '什么是端侧“物理数据擦除”？' : 'What is the client-side "Physical Data Purge"?',
      answer: zh
        ? '这是一项为了应对物理级终端安全威胁而设计的机制。当您在个人中心点击“清除数据”时，系统将调用浏览器底层存储模块对 LocalStorage, SessionStorage 进行物理覆盖写擦除，并销毁本地安全缓存。确保在手机或设备丢失、被盗时，不会泄漏 any 以往的交易痕迹。'
        : 'Designed for physical device security, this feature overrides and purges all LocalStorage, SessionStorage, and cryptography cookies when triggered. Even if your physical terminal is seized, stolen, or lost, no residual forensic footprints of your historical swaps will remain on the browser.'
    },
    {
      category: 'trading',
      question: zh ? '为什么最终收到金额和预估金额会有轻微偏差？' : 'Why is there a slight discrepancy between estimated and received amounts?',
      answer: zh
        ? '加密货币价格波动剧烈且实时变化。在浮动汇率模式下，最终兑换汇率将根据交易在区块链上获得确认时的最佳市场报价决定；此外，最终到账金额会自动扣除发送交易所必需的底层网络矿工费 (Network Fee)。如果您需要精确金额，可以使用锁定汇率 20 分钟的“固定汇率”模式。'
        : 'Cryptocurrencies are subject to market volatility. Under Floating Rate swaps, the conversion rate is calculated exactly when your deposit is confirmed on-chain. Additionally, the final payout automatically deducts the native blockchain network (gas) fee. For predictable outcomes, select "Fixed Rate" mode, which locks the exchange rate for 20 minutes.'
    },
    {
      category: 'trading',
      question: zh ? '充值后需要多久才能收到兑换好的代币？' : 'How long does it take to receive the swapped tokens after depositing?',
      answer: zh
        ? '在我们检测到您的充值并获得足够的区块链网络确认数后，Uchange 的去中心化清算引擎会在 2 至 10 分钟内完成匹配并将目标代币汇至您的收币钱包。总时间取决于充值币种的网络拥堵程度及交易所要求的块确认深度。'
        : 'Once your deposit registers and reaches the required blockchain confirmation depth, our automated clearing engine executes the swap and transmits the funds to your destination wallet, which typically takes between 2 to 10 minutes. The speed is subject to the source network\'s block time and traffic.'
    },
    {
      category: 'trading',
      question: zh ? '什么是“充值地址确认数”？' : 'What are "Deposit Confirmations"?',
      answer: zh
        ? '确认数代表区块打包并累加在您交易之后的数量。由于部分链可能发生短暂回滚，为防止“双花攻击 (Double-Spend)”，不同的充值币种需要不同的确认块数（如 ETH/ERC20 需要 12-64 个确认，而 BTC 需要 1 个确认）后，系统才会开始兑换流程。'
        : 'Confirmations indicate the number of blocks added to the blockchain since your deposit transaction was recorded. To prevent double-spend attacks, different chains require different confirmation depths (e.g., 12-64 blocks for Ethereum/ERC-20, 1 block for Bitcoin) before our system initiates the execution process.'
    },
    {
      category: 'trading',
      question: zh ? '创建交易失败的原因？' : 'What are the reasons for transaction creation failure?',
      answer: zh
        ? '收款地址错误，或者是收款地址已经被多家机构标记为风险。为了保护隐私，这几种情况都不允许创建交易，请更换其他新地址。'
        : 'An incorrect destination address or an address flagged as high-risk by multiple security institutions. To safeguard privacy and financial security, transaction creation is prohibited under these conditions. Please use a clean, new destination address.'
    },
    {
      category: 'referral',
      question: zh ? 'ZK-Referral 零知识推广分润是如何保护隐私的？' : 'How does ZK-Referral protect my privacy?',
      answer: zh
        ? '传统的推广体系需要关联用户社交身份。Uchange 的 ZK-Referral 采用零知识关联技术，仅在底层数据库中记录经过哈希的无意义映射关系。推广者可以随时提取佣金，而被推荐人的账户信息、交易细节及充提历史对推广者完全不可见。'
        : 'Unlike traditional affiliate programs linking social identities, ZK-Referral operates using zero-knowledge mapping hashes. Referrers receive payouts calculated via anonymous smart routing, but they cannot see the identity, specific trade history, or volume details of their referees.'
    },
    {
      category: 'referral',
      question: zh ? '佣金提现有哪些规则与限制？' : 'What are the withdrawal rules and constraints for referrals?',
      answer: zh
        ? '为了防止网络粉尘攻击并优化链上矿工费成本，提现的最低限额设定为等值 10 USDT。提现支持常见的低手续费主流网络（如 TRC-20、BSC）。提交提现申请后，系统经过自动化合规审计，通常会在 1 小时内打款至您的提现目的地址。'
        : 'To mitigate blockchain dust attacks, the minimum threshold for commission payout is 10 USDT. Withdrawals are processed through cost-efficient networks like TRC-20 or BNB Chain. Once requested, the automated auditing protocol usually dispatches the funds to your wallet within 1 hour.'
    },
    {
      category: 'referral',
      question: zh ? '如果交易失败，资金会退回原账户吗？' : 'If a swap fails, are funds refunded to the original account?',
      answer: zh
        ? '若交易因汇率剧烈变化、支付超时或其他不可抗力失败，系统会自动将资金原路退回至您在创建订单时填写的“退款地址 (Refund Address)”。退款金额将扣除相应的网络交易手续费。'
        : 'If an exchange fails due to extreme rate changes, network timeout, or unexpected conditions, the clearing system automatically returns the funds to your provided Refund Address, deducting blockchain gas costs.'
    }
  ]
})

const filteredFaqs = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  return allFaqs.value.filter(faq => {
    // Category filter
    if (activeCategory.value !== 'all' && faq.category !== activeCategory.value) {
      return false
    }
    // Search query filter
    if (query) {
      const matchQ = faq.question.toLowerCase().includes(query)
      const matchA = faq.answer.toLowerCase().includes(query)
      return matchQ || matchA
    }
    return true
  })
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

.faq-container {
  flex: 1;
  padding: 6.4vw;
  display: flex;
  flex-direction: column;
  gap: 5.33vw;
  overflow-y: auto;
  padding-bottom: 26.6vw;
}

.search-wrap {
  position: relative;
  width: 100%;
  flex-shrink: 0; // Prevents search bar height collapse
  
  .cyber-search-input {
    width: 100%;
    box-sizing: border-box;
    height: 13.86vw;
    padding: 0 4.26vw 0 12.26vw;
    background: var(--bg-input);
    border: 1px solid var(--border-light);
    border-radius: 3.73vw;
    font-size: 4vw;
    color: var(--text-primary);
    outline: none;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    
    &:focus {
      border-color: var(--accent-cyan);
      background: rgba(255, 255, 255, 0.05);
      box-shadow: 0 0 3.73vw rgba(16, 185, 129, 0.15);
    }
  }
  
  .search-icon {
    position: absolute;
    left: 4.26vw;
    top: 50%;
    transform: translateY(-50%);
    font-size: 4.8vw;
    color: var(--text-tertiary);
  }
}

.category-tabs {
  display: flex;
  gap: 2.13vw;
  overflow-x: auto;
  padding-bottom: 1.06vw;
  flex-shrink: 0; // Prevents horizontal tab bar height collapse
  
  &::-webkit-scrollbar {
    display: none;
  }
  
  .category-tab {
    display: flex;
    align-items: center;
    gap: 1.6vw;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--border-light);
    border-radius: 5.33vw;
    padding: 2.13vw 4.26vw;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s ease;
    
    .tab-emoji {
      font-size: 3.73vw;
    }
    
    .tab-label {
      font-size: 3.46vw;
      font-weight: 500;
      color: var(--text-secondary);
    }
    
    &:active {
      transform: scale(0.95);
    }
    
    &.active {
      background: var(--grad-primary);
      border-color: transparent;
      box-shadow: 0 1.06vw 3.2vw rgba(16, 185, 129, 0.15);
      
      .tab-label {
        color: #000;
        font-weight: 600;
      }
    }
  }
}

.faq-list {
  display: flex;
  flex-direction: column;
  gap: 3.2vw;
}

.faq-item {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 4.26vw;
  overflow: hidden;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
  
  &:hover {
    border-color: rgba(16, 185, 129, 0.2);
    box-shadow: 0 1.06vw 5.33vw rgba(16, 185, 129, 0.04);
  }
  
  &.open {
    border-color: rgba(16, 185, 129, 0.4);
    box-shadow: 0 1.06vw 6.4vw rgba(16, 185, 129, 0.08);
    
    .q-arrow-icon {
      transform: rotate(180deg);
      color: var(--accent-cyan);
    }
  }
}

.faq-question-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4.8vw 5.33vw;
  gap: 4.26vw;
  
  .q-content {
    display: flex;
    gap: 3.2vw;
    align-items: flex-start;
  }
  
  .q-prefix {
    font-size: 4.26vw;
    font-weight: 800;
    color: var(--accent-cyan);
    background: rgba(16, 185, 129, 0.1);
    width: 6.4vw;
    height: 6.4vw;
    border-radius: 1.6vw;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  
  .q-text {
    font-size: 4.26vw; // Enlarged, highly legible text size for questions (16px equivalent)
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.4;
  }
  
  .q-arrow-icon {
    font-size: 3.73vw;
    color: var(--text-tertiary);
    transition: transform 0.3s ease;
  }
}

.faq-answer-wrapper {
  overflow: hidden;
  transition: max-height 0.3s ease-in-out;
}

.faq-answer-inner {
  display: flex;
  gap: 3.2vw;
  padding: 0 5.33vw 5.33vw;
  border-top: 0.26vw solid rgba(255, 255, 255, 0.02);
  margin-top: -1.06vw;
  padding-top: 4.26vw;
  align-items: flex-start;
  
  .a-prefix {
    font-size: 3.73vw;
    font-weight: 800;
    color: var(--accent-emerald);
    background: rgba(16, 185, 129, 0.1);
    width: 6.4vw;
    height: 6.4vw;
    border-radius: 1.6vw;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  
  .a-text {
    margin: 0;
    font-size: 3.73vw; // Legible text size for answers (14px equivalent)
    color: var(--text-secondary);
    line-height: 1.6;
    flex: 1;
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16vw 5.33vw;
  gap: 3.2vw;
  
  .empty-icon {
    font-size: 12.8vw;
  }
  
  .empty-text {
    font-size: 3.73vw;
    color: var(--text-tertiary);
  }
}
</style>
