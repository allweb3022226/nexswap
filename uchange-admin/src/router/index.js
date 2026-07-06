import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/utils/auth.js'
import AdminLayout from '@/layouts/AdminLayout.vue'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/Login.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: AdminLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '概览' },
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('@/views/users/List.vue'),
        meta: { title: '用户管理' },
      },
      {
        path: 'users/:id',
        name: 'user-detail',
        component: () => import('@/views/users/Detail.vue'),
        meta: { title: '用户详情' },
      },
      {
        path: 'orders',
        name: 'orders',
        component: () => import('@/views/orders/List.vue'),
        meta: { title: '订单管理' },
      },
      {
        path: 'orders/:id',
        name: 'order-detail',
        component: () => import('@/views/orders/Detail.vue'),
        meta: { title: '订单详情' },
      },
      {
        path: 'commissions',
        name: 'commissions',
        component: () => import('@/views/commissions/List.vue'),
        meta: { title: '佣金明细' },
      },
      {
        path: 'withdrawals',
        name: 'withdrawals',
        component: () => import('@/views/withdrawals/List.vue'),
        meta: { title: '提现管理' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory('/admin/'),
  routes,
})

router.beforeEach((to, from, next) => {
  if (to.meta.public) {
    if (to.name === 'login' && getToken()) {
      next({ path: '/dashboard' })
      return
    }
    next()
    return
  }
  if (!getToken()) {
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }
  next()
})

export default router
