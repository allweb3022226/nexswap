<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
        <el-form-item label="订单 ID">
          <el-input v-model="filters.orderId" clearable style="width: 160px" />
        </el-form-item>
        <el-form-item label="买家 ID">
          <el-input v-model="filters.buyerId" clearable style="width: 100px" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="filters.beneficiaryUsername" clearable placeholder="模糊搜索" style="width: 120px" />
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="filters.commissionType" clearable placeholder="全部" style="width: 120px">
            <el-option label="直推 L1" value="two_tier_l1" />
            <el-option label="间推 L2" value="two_tier_l2" />
            <el-option label="级差" value="differential" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column label="订单 ID" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <router-link :to="`/orders/${row.orderId}`">{{ row.orderId }}</router-link>
          </template>
        </el-table-column>
        <el-table-column label="用户 ID" width="120">
          <template #default="{ row }">
            <router-link v-if="row.beneficiaryId" :to="`/users/${row.beneficiaryId}`" class="mono">
              <span :title="row.beneficiaryId">{{ truncateMiddle(row.beneficiaryId, 6, 4) }}</span>
            </router-link>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="用户名" min-width="100">
          <template #default="{ row }">
            <router-link v-if="row.beneficiaryId" :to="`/users/${row.beneficiaryId}`">
              {{ row.username || '—' }}
            </router-link>
            <span v-else>{{ row.username || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="佣金" width="100" align="right">
          <template #default="{ row }">{{ formatNum(row.commissionAmount) }}</template>
        </el-table-column>
        <el-table-column label="类型" width="110">
          <template #default="{ row }">{{ row.commissionType || '—' }}</template>
        </el-table-column>
        <el-table-column label="计算基数" width="100" align="right">
          <template #default="{ row }">{{ formatNum(row.baseAmount) }}</template>
        </el-table-column>
        <el-table-column label="购买人 ID" width="120">
          <template #default="{ row }">
            <router-link v-if="row.buyerId" :to="`/users/${row.buyerId}`" class="mono">
              <span :title="row.buyerId">{{ truncateMiddle(row.buyerId, 6, 4) }}</span>
            </router-link>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.confirmedAt) }}</template>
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
import { fetchCommissions } from '@/api/admin.js'
import { formatDateTime, truncateMiddle } from '@/utils/constants.js'

const loading = ref(false)
const list = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filters = reactive({
  orderId: '',
  buyerId: '',
  beneficiaryUsername: '',
  commissionType: '',
})

function formatNum(n) {
  if (n == null || n === '') return '—'
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('en-US', { maximumFractionDigits: 4 })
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
    const data = await fetchCommissions(buildQuery())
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
</style>
