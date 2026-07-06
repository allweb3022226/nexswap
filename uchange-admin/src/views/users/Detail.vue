<template>
  <div v-loading="loading">
    <el-page-header @back="$router.push('/users')" content="用户详情" class="page-header" />

    <template v-if="user">
      <el-card shadow="never" class="section">
        <template #header>基本信息</template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="用户 ID">{{ user.id }}</el-descriptions-item>
          <el-descriptions-item label="用户名">{{ user.username }}</el-descriptions-item>
          <el-descriptions-item label="邮箱">
            {{ user.email || '—' }}
            <el-tag v-if="user.emailVerified" size="small" type="success" style="margin-left: 6px">已验证</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="账号类型">{{ accountTypeLabel(user.accountType) }}</el-descriptions-item>
          <el-descriptions-item label="游客 ID">{{ user.guestId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="user.status === 'active' ? 'success' : 'danger'" size="small">
              {{ statusLabel(user.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="角色">{{ user.role }}</el-descriptions-item>
          <el-descriptions-item label="注册时间" :span="2">{{ formatDateTime(user.createdAt) }}</el-descriptions-item>
        </el-descriptions>
        <div class="actions">
          <el-button
            v-if="user.status === 'active'"
            type="danger"
            plain
            @click="toggleStatus('disabled')"
          >
            禁用账号
          </el-button>
          <el-button v-else type="success" plain @click="toggleStatus('active')">启用账号</el-button>
        </div>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>推荐关系</template>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="上级">
            <template v-if="user.parentId">
              <router-link :to="`/users/${user.parentId}`">{{ user.parentUsername }}</router-link>
              <span class="muted"> ({{ user.parentInviteCode }})</span>
            </template>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="邀请码">{{ user.inviteCode || '—' }}</el-descriptions-item>
          <el-descriptions-item label="分享链接" :span="2">
            <span class="mono">{{ user.shareLink || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="团队路径" :span="2">
            <span class="mono">{{ user.path || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="深度">{{ user.depth }}</el-descriptions-item>
          <el-descriptions-item label="直推 / 团队">{{ user.directCount }} / {{ user.teamCount }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>等级与业绩</template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="等级">{{ levelLabel(user.level) }}</el-descriptions-item>
          <el-descriptions-item label="级差比例">{{ user.levelRate }}</el-descriptions-item>
          <el-descriptions-item label="团队业绩 (USDT)">{{ formatNum(user.teamVolumeTotal) }}</el-descriptions-item>
          <el-descriptions-item label="升级时间" :span="3">{{ formatDateTime(user.levelUpdatedAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>佣金资产</template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="累计佣金">{{ formatNum(user.commissionTotal) }}</el-descriptions-item>
          <el-descriptions-item label="可提现">{{ formatNum(user.availableBalance) }}</el-descriptions-item>
          <el-descriptions-item label="冻结">{{ formatNum(user.frozenBalance) }}</el-descriptions-item>
          <el-descriptions-item label="提现地址" :span="3">
            <span class="mono">{{ user.withdrawAddress || '—' }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section">
        <template #header>直推下级 ({{ user.directReferrals?.total || 0 }})</template>
        <el-table :data="user.directReferrals?.list || []" size="small" stripe>
          <el-table-column prop="username" label="用户名" />
          <el-table-column label="类型" width="100">
            <template #default="{ row }">{{ accountTypeLabel(row.accountType) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">{{ statusLabel(row.status) }}</template>
          </el-table-column>
          <el-table-column label="注册时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-card shadow="never" class="section">
            <template #header>最近订单</template>
            <el-table :data="user.recentOrders || []" size="small" stripe>
              <el-table-column prop="id" label="订单 ID" show-overflow-tooltip />
              <el-table-column label="状态" width="90">
                <template #default="{ row }">{{ ORDER_STATUS_MAP[row.status] || row.status }}</template>
              </el-table-column>
              <el-table-column label="成交额" width="90" align="right">
                <template #default="{ row }">{{ row.turnoverUsdt ?? '—' }}</template>
              </el-table-column>
            </el-table>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card shadow="never" class="section">
            <template #header>最近佣金</template>
            <el-table :data="user.recentCommissions || []" size="small" stripe>
              <el-table-column prop="orderId" label="订单" show-overflow-tooltip />
              <el-table-column label="类型" width="90">
                <template #default="{ row }">{{ COMMISSION_TYPE_MAP[row.commissionType] }}</template>
              </el-table-column>
              <el-table-column prop="commissionAmount" label="金额" width="80" align="right" />
            </el-table>
          </el-card>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchUserDetail, updateUserStatus } from '@/api/admin.js'
import {
  formatDateTime,
  accountTypeLabel,
  statusLabel,
  levelLabel,
  ORDER_STATUS_MAP,
  COMMISSION_TYPE_MAP,
} from '@/utils/constants.js'

const route = useRoute()
const loading = ref(false)
const user = ref(null)

function formatNum(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0'
  return v.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

async function loadData() {
  loading.value = true
  try {
    user.value = await fetchUserDetail(route.params.id)
  } catch (err) {
    ElMessage.error(err?.msg || '加载失败')
  } finally {
    loading.value = false
  }
}

async function toggleStatus(status) {
  const action = status === 'disabled' ? '禁用' : '启用'
  try {
    await ElMessageBox.confirm(`确定${action}该用户？`, '确认', { type: 'warning' })
    await updateUserStatus(user.value.id, status)
    user.value.status = status
    ElMessage.success(`${action}成功`)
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
.actions {
  margin-top: 16px;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 13px;
  word-break: break-all;
}
.muted {
  color: #909399;
  font-size: 13px;
}
</style>
