<template>
  <div>
    <el-alert
      v-if="wallet.withdrawWalletAddress"
      :title="walletAlertTitle"
      type="info"
      :closable="false"
      show-icon
      class="wallet-alert"
    />

    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width: 120px">
            <el-option v-for="(label, key) in WITHDRAW_STATUS_MAP" :key="key" :label="label" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="filters.username" clearable style="width: 120px" />
        </el-form-item>
        <el-form-item label="地址">
          <el-input v-model="filters.address" clearable style="width: 160px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column label="申请时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="用户" width="100">
          <template #default="{ row }">
            <router-link :to="`/users/${row.userId}`">{{ row.username }}</router-link>
          </template>
        </el-table-column>
        <el-table-column prop="amount" label="金额" width="90" align="right" />
        <el-table-column prop="currency" label="币种" width="100" />
        <el-table-column label="地址" min-width="160">
          <template #default="{ row }">
            <span class="mono" :title="row.address">{{ truncateMiddle(row.address, 8, 6) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="withdrawTagType(row.status)" size="small">
              {{ WITHDRAW_STATUS_MAP[row.status] || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Tx Hash" min-width="140">
          <template #default="{ row }">
            <span v-if="row.txHash" class="mono" :title="row.txHash">{{ truncateMiddle(row.txHash, 8, 6) }}</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="拒绝原因" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.rejectReason || '—' }}</template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @current-change="loadData"
          @size-change="handleSearch"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { fetchWithdrawals, fetchWithdrawalWallet } from '@/api/admin.js'
import { formatDateTime, truncateMiddle, WITHDRAW_STATUS_MAP } from '@/utils/constants.js'

const route = useRoute()
const loading = ref(false)
const list = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const wallet = reactive({
  withdrawWalletBalance: 0,
  withdrawWalletAddress: '',
})
const filters = reactive({
  status: route.query.status || '',
  username: '',
  address: '',
})

const walletAlertTitle = computed(() => {
  const bal = Number(wallet.withdrawWalletBalance).toLocaleString('en-US', { maximumFractionDigits: 2 })
  return `提现钱包 ${wallet.withdrawWalletAddress} · 余额 ${bal} USDT`
})

function withdrawTagType(s) {
  if (s === 'paid') return 'success'
  if (s === 'rejected') return 'danger'
  if (s === 'pending') return 'warning'
  return 'info'
}

function buildQuery() {
  const q = { page: page.value, pageSize: pageSize.value }
  Object.entries(filters).forEach(([k, v]) => {
    if (v) q[k] = v
  })
  return q
}

async function loadWallet() {
  try {
    const data = await fetchWithdrawalWallet()
    Object.assign(wallet, data)
  } catch {
    /* ignore */
  }
}

async function loadData() {
  loading.value = true
  try {
    const data = await fetchWithdrawals(buildQuery())
    list.value = data.list || []
    total.value = data.total || 0
  } catch (err) {
    ElMessage.error(err?.msg || '加载失败')
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.value = 1
  loadData()
}

function handleReset() {
  filters.status = ''
  filters.username = ''
  filters.address = ''
  handleSearch()
}

watch(
  () => route.query.status,
  (v) => {
    if (v) {
      filters.status = String(v)
      handleSearch()
    }
  },
  { immediate: true }
)

onMounted(() => {
  loadWallet()
  if (!route.query.status) loadData()
})
</script>

<style scoped>
.wallet-alert {
  margin-bottom: 16px;
}
.filter-card {
  margin-bottom: 16px;
}
.pager {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 13px;
}
.muted {
  color: #909399;
}
</style>
