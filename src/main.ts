import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import 'vant/lib/index.css'
import './assets/styles/global.css'
import 'virtual:uno.css'
import App from './App.vue'
import { useAuthStore } from '@/stores/auth.store'
import { useAppStore } from '@/stores/app.store'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// 初始化 store
const authStore = useAuthStore()
const appStore = useAppStore()

Promise.all([
  authStore.init(),
]).then(() => {
  appStore.initNetworkListener()
  app.mount('#app')
})
