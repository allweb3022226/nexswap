<template>
  <div v-loading="loading">
    <el-page-header @back="$router.push('/orders')" content="订单详情" class="page-header" />

    <template v-if="order">
      <el-card shadow="never" class="section">
        <template #header>
          <div class="header-row">
            <span>订单概要</span>
            <div class="header-actions">
              <el-button
                type="primary"
                size="small"
                :loading="syncing"
                @click="handleSync"
              >
                同步订单
              </el-button>
              <el-button
                v-if="canRetry"
                type="warning"
                size="small"
                @click="handleRetry"
              >
                重试结算
              </el-button>
            </div>
          </div>
        </template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="订单 ID" :span="2">{{ order.id }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ order.type }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ ORDER_STATUS_MAP[order.status] || order.status }}</el-descriptions-item>
          <el-descriptions-item label="身份">{{ IDENTITY_TYPE_MAP[order.identity_type] }}</el-descriptions-item>
          <el-descriptions-item label="用户">
            <router-link v-if="order.userId" :to="`/users/${order.userId}`">{{ order.username }}</router-link>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="游客 ID">{{ order.guestId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatDateTime(order.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间" :span="2">{{ formatDateTime(order.updatedAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>兑换信息</template>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="From">{{ order.fromCoin }} ({{ order.fromNetwork }})</el-descriptions-item>
          <el-descriptions-item label="To">{{ order.toCoin }} ({{ order.toNetwork }})</el-descriptions-item>
          <el-descriptions-item label="预期 From">{{ order.amountExpectedFrom }}</el-descriptions-item>
          <el-descriptions-item label="预期 To">{{ order.amountExpectedTo }}</el-descriptions-item>
          <el-descriptions-item label="实际 From">{{ order.amountFrom || '—' }}</el-descriptions-item>
          <el-descriptions-item label="实际 To">{{ order.amountTo || '—' }}</el-descriptions-item>
          <el-descriptions-item label="付款地址" :span="2">
            <span class="mono">{{ order.payinAddress || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="收款地址" :span="2">
            <span class="mono">{{ order.payoutAddress || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="Payin Hash" :span="2">
            <span class="mono">{{ order.payinHash || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="Payout Hash" :span="2">
            <span class="mono">{{ order.payoutHash || '—' }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>结算信息</template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="成交额 V (USDT)">{{ order.turnoverUsdt ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="平台利润 P">{{ order.platformRevenue ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="结算状态">
            <el-tag :type="settlementTagType(order.settlementStatus)" size="small">
              {{ SETTLEMENT_STATUS_MAP[order.settlementStatus] }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="业绩冒泡">{{ order.performanceApplied ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="二级结算">{{ order.twoTierSettled ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="级差结算">{{ order.differentialSettled ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="完成时间" :span="2">{{ formatDateTime(order.settlementCompletedAt) }}</el-descriptions-item>
          <el-descriptions-item label="失败原因" :span="3">
            <span class="error-text">{{ order.settlementError || '—' }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="order.levelSnapshots?.length" class="snapshots">
          <div class="snap-title">级差等级快照</div>
          <el-table :data="order.levelSnapshots" size="small" stripe>
            <el-table-column prop="userId" label="用户 ID" />
            <el-table-column prop="level" label="等级" width="80" />
            <el-table-column prop="levelRate" label="比例" width="80" />
          </el-table>
        </div>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>本单佣金 ({{ order.commissions?.length || 0 }})</template>
        <el-table :data="order.commissions || []" stripe size="small">
          <el-table-column prop="beneficiaryUsername" label="受益人" width="120" />
          <el-table-column label="模块" width="100">
            <template #default="{ row }">{{ COMMISSION_MODULE_MAP[row.commissionModule] }}</template>
          </el-table-column>
          <el-table-column label="类型" width="90">
            <template #default="{ row }">{{ COMMISSION_TYPE_MAP[row.commissionType] }}</template>
          </el-table-column>
          <el-table-column prop="baseAmount" label="基数 P" width="80" align="right" />
          <el-table-column prop="rate" label="比例" width="70" />
          <el-table-column prop="commissionAmount" label="佣金" width="80" align="right" />
          <el-table-column label="时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.confirmedAt) }}</template>
          </el-table-column>
        </el-table>
      </el-card>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchOrderDetail, retryOrderSettlement, syncOrderStatus } from '@/api/admin.js'
import {
  formatDateTime,
  ORDER_STATUS_MAP,
  SETTLEMENT_STATUS_MAP,
  IDENTITY_TYPE_MAP,
  COMMISSION_MODULE_MAP,
  COMMISSION_TYPE_MAP,
} from '@/utils/constants.js'

const route = useRoute()
const loading = ref(false)
const syncing = ref(false)
const order = ref(null)

const canRetry = computed(() => {
  if (!order.value) return false
  return order.value.status === 'finished'
    && ['failed', 'pending'].includes(order.value.settlementStatus)
})

function settlementTagType(s) {
  if (s === 'completed') return 'success'
  if (s === 'failed') return 'danger'
  if (s === 'processing') return 'warning'
  return 'info'
}

function applySyncResult(data) {
  if (!order.value || !data) return
  if (data.status) order.value.status = data.status
  const result = data.result
  if (!result || typeof result !== 'object') return
  const fields = [
    'amountExpectedFrom',
    'amountExpectedTo',
    'amountFrom',
    'amountTo',
    'payinAddress',
    'payoutAddress',
    'payinHash',
    'payoutHash',
    'fromCoin',
    'toCoin',
    'fromNetwork',
    'toNetwork',
    'type',
    'updatedAt',
  ]
  for (const key of fields) {
    if (result[key] != null) order.value[key] = result[key]
  }
}

async function loadData() {
  loading.value = true
  try {
    order.value = await fetchOrderDetail(route.params.id)
  } catch (err) {
    ElMessage.error(err?.msg || '加载失败')
  } finally {
    loading.value = false
  }
}

async function handleSync() {
  if (!order.value?.id || syncing.value) return
  syncing.value = true
  try {
    const data = await syncOrderStatus(order.value.id)
    applySyncResult(data)
    const statusText = ORDER_STATUS_MAP[data?.status] || data?.status || '—'
    ElMessage.success(
      data?.statusChanged
        ? `同步成功：${statusText}`
        : `状态未变化：${statusText}`
    )
  } catch (err) {
    ElMessage.error(err?.msg || '同步失败')
  } finally {
    syncing.value = false
  }
}

async function handleRetry() {
  try {
    await ElMessageBox.confirm('确定重试结算？', '确认', { type: 'warning' })
    await retryOrderSettlement(order.value.id)
    ElMessage.success('已提交重试')
    loadData()
  } catch (err) {
    if (err !== 'cancel' && err?.msg) ElMessage.error(err.msg)
  }
}

onMounted(loadData)
</script>

<style scoped>
.page-header {
  margin-bottom: 16px;
}
.section {
  margin-bottom: 16px;
}
.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.header-actions {
  display: flex;
  gap: 8px;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 13px;
  word-break: break-all;
}
.error-text {
  color: #f56c6c;
}
.snapshots {
  margin-top: 16px;
}
.snap-title {
  font-size: 13px;
  color: #606266;
  margin-bottom: 8px;
}
</style>
