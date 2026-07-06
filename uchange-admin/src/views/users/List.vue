<template>
  <div>
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
        <el-form-item label="用户名">
          <el-input v-model="filters.username" clearable placeholder="模糊搜索" style="width: 140px" />
        </el-form-item>
        <el-form-item label="邀请码">
          <el-input v-model="filters.inviteCode" clearable placeholder="精确" style="width: 120px" />
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="filters.accountType" clearable placeholder="全部" style="width: 120px">
            <el-option label="注册用户" value="registered" />
            <el-option label="游客" value="guest" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width: 100px">
            <el-option label="正常" value="active" />
            <el-option label="已禁用" value="disabled" />
          </el-select>
        </el-form-item>
        <el-form-item label="等级">
          <el-select v-model="filters.level" clearable placeholder="全部" style="width: 100px">
            <el-option label="普通" value="none" />
            <el-option label="L1" value="L1" />
            <el-option label="L2" value="L2" />
            <el-option label="L3" value="L3" />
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
        <el-table-column label="序号" width="60" align="center">
          <template #default="{ $index }">{{ (page - 1) * pageSize + $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="用户 ID" width="120">
          <template #default="{ row }">
            <span class="mono" :title="row.id">{{ truncateMiddle(row.id, 6, 4) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="username" label="用户名" min-width="110" />
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ accountTypeLabel(row.accountType) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'success' : 'danger'" size="small">
              {{ statusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="inviteCode" label="邀请码" width="100" />
        <el-table-column label="等级" width="70">
          <template #default="{ row }">{{ levelLabel(row.level) }}</template>
        </el-table-column>
        <el-table-column label="团队业绩" width="110" align="right">
          <template #default="{ row }">{{ formatNum(row.teamVolumeTotal) }}</template>
        </el-table-column>
        <el-table-column label="可提现" width="100" align="right">
          <template #default="{ row }">{{ formatNum(row.availableBalance) }}</template>
        </el-table-column>
        <el-table-column prop="directCount" label="直推" width="60" align="center" />
        <el-table-column label="注册时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="goDetail(row.id)">详情</el-button>
            <el-button
              v-if="row.status === 'active'"
              link
              type="danger"
              @click="toggleStatus(row, 'disabled')"
            >
              禁用
            </el-button>
            <el-button
              v-else
              link
              type="success"
              @click="toggleStatus(row, 'active')"
            >
              启用
            </el-button>
            <el-dropdown trigger="click" @command="(level) => setLevel(row, level)">
              <el-button link type="warning">等级</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-for="opt in USER_LEVEL_OPTIONS"
                    :key="opt.value"
                    :command="opt.value"
                    :disabled="row.level === opt.value"
                  >
                    {{ opt.label }}
                    <span v-if="row.level === opt.value" class="current-tag">（当前）</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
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
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchUsers, updateUserStatus, updateUserLevel } from '@/api/admin.js'
import {
  formatDateTime,
  accountTypeLabel,
  statusLabel,
  levelLabel,
  truncateMiddle,
  USER_LEVEL_OPTIONS,
} from '@/utils/constants.js'

const router = useRouter()
const loading = ref(false)
const list = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filters = reactive({
  username: '',
  inviteCode: '',
  accountType: '',
  status: '',
  level: '',
})

function formatNum(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0'
  return v.toLocaleString('en-US', { maximumFractionDigits: 2 })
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
    const data = await fetchUsers(buildQuery())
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
  Object.keys(filters).forEach((k) => { filters[k] = '' })
  handleSearch()
}

function goDetail(id) {
  router.push(`/users/${id}`)
}

async function toggleStatus(row, status) {
  const action = status === 'disabled' ? '禁用' : '启用'
  try {
    await ElMessageBox.confirm(`确定${action}用户「${row.username}」？`, '确认', { type: 'warning' })
    await updateUserStatus(row.id, status)
    row.status = status
    ElMessage.success(`${action}成功`)
  } catch (err) {
    if (err !== 'cancel' && err?.msg) ElMessage.error(err.msg)
  }
}

async function setLevel(row, level) {
  if (row.level === level) return
  try {
    await ElMessageBox.confirm(
      `确定将用户「${row.username}」等级设为 ${levelLabel(level)}？`,
      '确认',
      { type: 'warning' }
    )
    const data = await updateUserLevel(row.id, level)
    row.level = data.level
    ElMessage.success('等级已更新')
  } catch (err) {
    if (err !== 'cancel' && err?.msg) ElMessage.error(err.msg)
  }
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
.mono {
  font-family: ui-monospace, monospace;
  font-size: 12px;
}
.current-tag {
  color: #909399;
  font-size: 12px;
}
</style>
