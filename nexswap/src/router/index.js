import { createRouter, createWebHistory } from 'vue-router'
import { bindInvite, savePendingRef } from '@/utils/guest.js'

const routes = [
  {
    path: '/',
    redirect: (to) => ({ path: '/swap', query: to.query }),
  },
  {
    path: '/register',
    redirect: (to) => ({ path: '/swap', query: to.query }),
  },
  {
    path: '/swap',
    name: 'swap',
    component: () => import('@/views/SwapView.vue'),
    meta: { tab: true, keepAlive: true },
  },
  {
    path: '/market',
    name: 'market',
    component: () => import('@/views/MarketView.vue'),
    meta: { tab: true, keepAlive: true },
  },
  {
    path: '/orders',
    name: 'orders',
    component: () => import('@/views/OrdersView.vue'),
    meta: { tab: true, keepAlive: true },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/views/profile/IndexView.vue'),
    meta: { tab: true, keepAlive: true },
  },
  {
    path: '/profile/commissions',
    name: 'commissions',
    component: () => import('@/views/profile/CommissionsView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/profile/invites',
    name: 'invites',
    component: () => import('@/views/profile/InvitesView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/profile/bind-email',
    name: 'bind-email',
    component: () => import('@/views/profile/BindEmailView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/profile/faq',
    name: 'faq',
    component: () => import('@/views/profile/FaqView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/profile/privacy',
    name: 'privacy',
    component: () => import('@/views/profile/PrivacyView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/withdraw',
    name: 'withdraw',
    component: () => import('@/views/WithdrawView.vue'),
    meta: { tab: false, keepAlive: false },
  },
  {
    path: '/order/:id',
    name: 'order-detail',
    component: () => import('@/views/OrderDetailView.vue'),
    meta: { tab: false, keepAlive: false },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

// 分享链接 ?ref= ：先进入 /swap 首屏，后台静默绑定上级
router.beforeEach((to, from, next) => {
  const refRaw = to.query.ref
  if (!refRaw || !String(refRaw).trim()) {
    next()
    return
  }

  const ref = String(refRaw).trim()
  savePendingRef(ref)

  bindInvite(ref).catch(() => {
    /* 邀请码无效不阻断；ref 已存 localStorage，下单时仍可带 ref */
  })

  const query = { ...to.query }
  delete query.ref
  const restQuery = Object.keys(query).length > 0 ? query : undefined

  if (to.path !== '/swap' || to.query.ref) {
    next({ path: '/swap', query: restQuery, replace: true })
    return
  }

  next()
})

export default router
