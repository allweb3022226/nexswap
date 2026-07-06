<template>
  <div v-loading="loading">
    <div class="section-title">平台概览</div>
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="24" :sm="12" :md="6" v-for="item in overviewCards" :key="item.key">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ item.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <div class="section-title">今日数据</div>
    <el-row :gutter="16" class="stat-row">
      <el-col :xs="24" :sm="12" :md="6" v-for="item in todayCards" :key="item.key">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ item.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="quick-card">
      <template #header>
        <span>快捷入口</span>
      </template>
      <el-space wrap>
        <el-button plain @click="$router.push('/users')">用户列表</el-button>
        <el-button plain @click="$router.push('/orders')">订单列表</el-button>
        <el-button plain @click="$router.push('/commissions')">佣金明细</el-button>
        <el-button plain @click="$router.push('/withdrawals')">提现管理</el-button>
      </el-space>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { fetchDashboardStats } from '@/api/admin.js'
import { ElMessage } from 'element-plus'

const loading = ref(false)
const stats = reactive({
  registerUserCount: 0,
  guestUserCount: 0,
  teamVolume: 0,
  totalOrderAmt: 0,
  registerUserCountToday: 0,
  guestUserCountToday: 0,
  teamVolumeTotalToday: 0,
  volumeToday: 0,
})

function formatNum(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0'
  return v.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

const overviewCards = computed(() => [
  { key: 'reg', label: '注册用户', value: stats.registerUserCount },
  { key: 'guest', label: '游客', value: stats.guestUserCount },
  { key: 'orders', label: '已完成订单', value: stats.totalOrderAmt },
  { key: 'teamVol', label: '总成交额', value: formatNum(stats.teamVolume) },
])

const todayCards = computed(() => [
  { key: 'regToday', label: '今日新注册', value: stats.registerUserCountToday },
  { key: 'guestToday', label: '今日新游客', value: stats.guestUserCountToday },
  { key: 'ordersToday', label: '今日订单', value: stats.volumeToday },
  { key: 'volToday', label: '今日成交额 (USDT)', value: formatNum(stats.teamVolumeTotalToday) },
])

async function loadData() {
  loading.value = true
  try {
    const data = await fetchDashboardStats()
    Object.assign(stats, data)
  } catch (err) {
    ElMessage.error(err?.msg || '加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
}
.stat-row {
  margin-bottom: 20px;
}
.stat-card {
  margin-bottom: 16px;
}
.stat-label {
  font-size: 13px;
  color: #909399;
  margin-bottom: 8px;
}
.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #303133;
}
.quick-card {
  margin-bottom: 16px;
}
</style>
