import { ref, watch } from 'vue'
import { clearOrders } from './storage.js'

const TOKEN_KEY = 'auth_token'
const storedUser = localStorage.getItem('user_state')
const storedToken = localStorage.getItem(TOKEN_KEY)

export const user = ref(storedUser ? JSON.parse(storedUser) : {
  isLoggedIn: false,
  id: '',
  nickname: '',
  email: '',
  avatar: '/images/cyber_user_avatar.png',
  token: storedToken || '',
  level: 'none',
  inviteCode: '',
  shareLink: '',
  assets: {
    total: 0,
    withdrawable: 0,
    frozen: 0
  },
  team: {
    volume: 0,
    directReferrals: 0
  },
})

watch(user, (newVal) => {
  localStorage.setItem('user_state', JSON.stringify(newVal))
}, { deep: true })

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || user.value.token || ''
  } catch {
    return ''
  }
}

/** 登录/注册成功后写入会话 */
export function setAuthSession({ id, username, token, inviteCode }) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  }
  user.value = {
    ...user.value,
    isLoggedIn: true,
    id: id ? String(id) : '',
    nickname: username || '',
    token: token || '',
    inviteCode: inviteCode || user.value.inviteCode || '',
    avatar: user.value.avatar || '/images/cyber_user_avatar.png',
  }
  clearOrders()
}

/** GET /api/user/me 返回数据写入本地状态 */
export function applyProfileFromApi(data) {
  if (!data) return
  user.value = {
    ...user.value,
    isLoggedIn: true,
    id: data.id ? String(data.id) : user.value.id,
    nickname: data.username || user.value.nickname,
    email: data.email || '',
    level: data.level || 'none',
    inviteCode: data.inviteCode || '',
    shareLink: data.shareLink || data.inviteLink || '',
    avatar: user.value.avatar || '/images/cyber_user_avatar.png',
    assets: {
      total: Number(data.commissionTotal) || 0,
      withdrawable: Number(data.availableBalance) || 0,
      frozen: Number(data.frozenBalance) || 0,
    },
    team: {
      volume: Number(data.teamVolumeTotal) || 0,
      directReferrals: Number(data.directCount) || 0,
    },
  }
}

export const login = (mockData = null) => {
  user.value = {
    isLoggedIn: true,
    id: 'UID' + Math.floor(Math.random() * 100000),
    nickname: 'CryptoMaster',
    avatar: '/images/cyber_user_avatar.png',
    token: '',
    assets: {
      total: 12500.50,
      withdrawable: 10000.00,
      frozen: 2500.50
    },
    team: {
      volume: 50000.00,
      directReferrals: 12
    },
    inviteCode: 'NEX2026',
    ...mockData
  }
}

export const logout = () => {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
  clearOrders()
  user.value = {
    isLoggedIn: false,
    id: '',
    nickname: '',
    email: '',
    avatar: '/images/cyber_user_avatar.png',
    token: '',
    level: 'none',
    inviteCode: '',
    shareLink: '',
    assets: {
      total: 0,
      withdrawable: 0,
      frozen: 0
    },
    team: {
      volume: 0,
      directReferrals: 0
    },
  }
}
