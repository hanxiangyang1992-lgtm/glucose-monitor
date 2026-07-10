import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: '登录', showBack: false },
  },
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '今日概览', showBack: false },
  },
  {
    path: '/meals',
    name: 'meals',
    component: () => import('@/views/MealListView.vue'),
    meta: { title: '饮食记录', showBack: false },
  },
  {
    path: '/meals/add',
    name: 'meal-add',
    component: () => import('@/views/MealAddView.vue'),
    meta: { title: '记录饮食', showBack: true },
  },
  {
    path: '/glucose',
    name: 'glucose',
    component: () => import('@/views/GlucoseListView.vue'),
    meta: { title: '血糖记录', showBack: false },
  },
  {
    path: '/glucose/add',
    name: 'glucose-add',
    component: () => import('@/views/GlucoseAddView.vue'),
    meta: { title: '记录血糖', showBack: true },
  },
  {
    path: '/report',
    name: 'report',
    component: () => import('@/views/ReportView.vue'),
    meta: { title: '健康报告', showBack: false },
  },
  {
    path: '/family',
    name: 'family',
    component: () => import('@/views/FamilyView.vue'),
    meta: { title: '家庭成员', showBack: false },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: '设置', showBack: false },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

// 导航守卫：未登录跳转到 /login
router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore()
  if (!to.meta.public && !authStore.isLoggedIn) {
    next('/login')
  } else if (to.meta.public && authStore.isLoggedIn) {
    next('/')
  } else {
    next()
  }
})

export default router
