import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import i18n from './locales'
import 'vant/es/toast/style'
import 'vant/es/dialog/style'

createApp(App).use(router).use(i18n).mount('#app')
