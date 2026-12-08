import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { title: '媒体库' },
  },
  {
    path: '/browse',
    name: 'Browse',
    component: () => import('@/views/Browse.vue'),
    meta: { title: '文件夹' },
  },
  {
    path: '/browse/:sourceId',
    name: 'BrowseSource',
    component: () => import('@/views/Browse.vue'),
    meta: { title: '浏览' },
  },
  {
    path: '/browse/:sourceId/:path(.*)',
    name: 'BrowseFolder',
    component: () => import('@/views/Browse.vue'),
    meta: { title: '浏览' },
  },
  {
    path: '/movie/:id',
    name: 'MovieDetail',
    component: () => import('@/views/MovieDetail.vue'),
    meta: { title: '详情' },
  },
  {
    path: '/play/:id',
    name: 'Player',
    component: () => import('@/views/Player.vue'),
    meta: { title: '播放' },
  },
  {
    path: '/recent',
    name: 'Recent',
    component: () => import('@/views/Recent.vue'),
    meta: { title: '最近添加' },
  },
  {
    path: '/playlist',
    name: 'Playlist',
    component: () => import('@/views/Playlist.vue'),
    meta: { title: '播放列表' },
  },
  {
    path: '/favorites',
    name: 'Favorites',
    component: () => import('@/views/Favorites.vue'),
    meta: { title: '收藏' },
  },
  {
    path: '/search',
    name: 'Search',
    component: () => import('@/views/Search.vue'),
    meta: { title: '搜索' },
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/Settings.vue'),
    meta: { title: '设置' },
  },
  {
    path: '/settings/sources',
    name: 'Sources',
    component: () => import('@/views/Sources.vue'),
    meta: { title: '扫描源管理' },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Set page title
router.afterEach((to) => {
  document.title = `${to.meta.title || '小轩影院'} - 小轩影院`;
});

export default router;
