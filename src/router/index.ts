import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      meta: { title: '项目列表' },
    },
    {
      path: '/project/:id',
      name: 'project',
      component: () => import('@/views/ProjectView.vue'),
      meta: { title: '项目详情' },
    },
    {
      path: '/project/:projectId/episode/:episodeId',
      name: 'analysis',
      component: () => import('@/views/AnalysisView.vue'),
      meta: { title: '分析结果' },
    },
    {
      path: '/project/:id/export',
      name: 'export',
      component: () => import('@/views/ExportView.vue'),
      meta: { title: '导出画本' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: '设置' },
    },
  ],
})

export default router
