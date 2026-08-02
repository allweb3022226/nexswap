<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
        <el-form-item label="用户名">
          <el-input v-model="filters.username" clearable placeholder="模糊搜索" style="width: 140px" />
        </el-form-item>
        <el-form-item label="订单 ID">
          <el-input v-model="filters.id" clearable placeholder="Changelly ID" style="width: 180px" />
        </el-form-item>
        <el-form-item label="订单状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width: 120px">
            <el-option label="已完成" value="finished" />
            <el-option label="等待" value="waiting" />
            <el-option label="暂停" value="hold" />
            <el-option label="超时" value="overdue" />
          </el-select>
        </el-form-item>
        <el-form-item label="用户 ID">
          <el-input v-model="filters.userId" clearable style="width: 100px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column prop="id" label="订单 ID" min-width="140" show-overflow-tooltip />
        <el-table-column label="用户 ID" width="120">
          <template #default="{ row }">
            <router-link v-if="row.userId" :to="`/users/${row.userId}`" class="mono">
              <span :title="row.userId">{{ truncateMiddle(row.userId, 6, 4) }}</span>
            </router-link>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="用户名" min-width="100">
          <template #default="{ row }">
            <router-link v-if="row.userId" :to="`/users/${row.userId}`">{{ row.username }}</router-link>
            <span v-else>{{ row.username || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="兑换对" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="pair-text">{{ pairText(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="80">
          <template #default="{ row }">{{ row.type || '—' }}</template>
        </el-table-column>
        <el-table-column label="实际转账" width="100" align="right">
          <template #default="{ row }">{{ row.amountFrom || '—' }}</template>
        </el-table-column>
        <el-table-column label="实际到账" width="100" align="right">
          <template #default="{ row }">{{ row.amountTo || '—' }}</template>
        </el-table-column>
        <el-table-column label="收款地址" min-width="140">
          <template #default="{ row }">
            <span v-if="row.payoutAddress" class="mono" :title="row.payoutAddress">
              {{ truncateMiddle(row.payoutAddress, 8, 6) }}
            </span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="收款哈希链接" min-width="160">
          <template #default="{ row }">
            <a
              v-if="row.payoutHashLink"
              class="link mono"
              :href="row.payoutHashLink"
              :title="hashFromLink(row.payoutHashLink)"
              target="_blank"
              rel="noopener noreferrer"
            >{{ truncateMiddle(hashFromLink(row.payoutHashLink), 8, 6) }}</a>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="交易量" width="100" align="right">
          <template #default="{ row }">{{ formatNum(row.turnoverUsdt) }}</template>
        </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              :loading="syncingId === row.id"
              :disabled="!row.id || Boolean(syncingId)"
              @click="handleSync(row)"
            >
              同步订单
            </el-button>
          </template>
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
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { fetchOrders, syncOrderStatus } from '@/api/admin.js'
import { formatDateTime, truncateMiddle, ORDER_STATUS_MAP } from '@/utils/constants.js'

const loading = ref(false)
const syncingId = ref('')
const list = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filters = reactive({
  username: '',
  id: '',
  status: '',
  userId: '',
})

function hashFromLink(link) {
  const s = String(link || '').trim()
  if (!s) return ''
  const part = s.split('/').pop() || s
  return part.split('?')[0]
}

function pairText(row) {
  const from = row.currencyFrom || row.fromCoin || '—'
  const to = row.currencyTo || row.toCoin || '—'
  return `${from} → ${to}`
}

function formatNum(n) {
  if (n == null || n === '') return '—'
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

function applySyncResult(row, data) {
  if (!row || !data) return
  if (data.status) row.status = data.status
  const result = data.result
  if (!result || typeof result !== 'object') return
  if (result.amountFrom != null) row.amountFrom = result.amountFrom
  if (result.amountTo != null) row.amountTo = result.amountTo
  if (result.payoutAddress != null) row.payoutAddress = result.payoutAddress
  if (result.payoutHashLink != null) row.payoutHashLink = result.payoutHashLink
  if (result.updatedAt != null) row.updatedAt = result.updatedAt
  if (result.currencyFrom != null) row.currencyFrom = result.currencyFrom
  if (result.currencyTo != null) row.currencyTo = result.currencyTo
  if (result.type != null) row.type = result.type
}

function buildQuery() {
  const q = { page: page.value, pageSize: pageSize.value }
  Object.entries(filters).forEach(([k, v]) => {
    if (v) q[k] = v
  })
  return q
}

async function loadData() {
  loading.value = true
  try {
    const data = await fetchOrders(buildQuery())
    list.value = data.list || []
    total.value = data.total || 0
    page.value = data.page || page.value
    pageSize.value = data.pageSize || pageSize.value
  } catch (err) {
    ElMessage.error(err?.msg || '加载失败')
  } finally {
    loading.value = false
  }
}

async function handleSync(row) {
  if (!row?.id || syncingId.value) return
  syncingId.value = row.id
  try {
    const data = await syncOrderStatus(row.id)
    applySyncResult(row, data)
    const statusText = ORDER_STATUS_MAP[data?.status] || data?.status || '—'
    ElMessage.success(
      data?.statusChanged
        ? `同步成功：${statusText}`
        : `状态未变化：${statusText}`
    )
  } catch (err) {
    ElMessage.error(err?.msg || '同步失败')
  } finally {
    syncingId.value = ''
  }
}

function handleSearch() {
  page.value = 1
  loadData()
}

function handleReset() {
  Object.keys(filters).forEach((k) => { filters[k] = '' })
  handleSearch()
}

onMounted(loadData)
</script>

<style scoped>
.filter-card {
  margin-bottom: 16px;
}
.pager {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
.muted {
  color: #909399;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 12px;
}
.link {
  color: #409eff;
  text-decoration: none;
}
.link:hover {
  text-decoration: underline;
}
.pair-text {
  white-space: nowrap;
}
</style>
