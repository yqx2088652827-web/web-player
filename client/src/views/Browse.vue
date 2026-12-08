<template>
  <div class="browse-page">
    <header class="page-header">
      <h1>文件夹浏览</h1>
    </header>

    <!-- Breadcrumb -->
    <nav v-if="breadcrumb.length > 0" class="breadcrumb">
      <template v-for="(crumb, index) in breadcrumb" :key="index">
        <span v-if="index > 0" class="breadcrumb-sep">/</span>
        <button
          class="breadcrumb-link"
          :class="{ active: index === breadcrumb.length - 1 }"
          @click="goToCrumb(index)"
        >{{ crumb.name }}</button>
      </template>
    </nav>

    <!-- Sort bar (only when showing video contents) -->
    <div v-if="!loading && videos.length > 0" class="sort-bar">
      <div class="sort-group glass">
        <label class="sort-label">排序</label>
        <select v-model="sortBy" class="sort-select" @change="applySort">
          <option value="file_name">名称</option>
          <option value="created_at">入库时间</option>
          <option value="file_size">大小</option>
          <option value="duration">时长</option>
        </select>
        <button class="sort-order-btn" @click="toggleOrder">{{ sortOrder === 'desc' ? '↓' : '↑' }}</button>
      </div>
      <span class="sort-count">{{ folders.length + videos.length }} 项</span>
    </div>

    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-else>
      <div v-if="folders.length === 0 && videos.length === 0" class="empty-state glass">
        <span class="empty-icon">📂</span>
        <p v-if="breadcrumb.length <= 1">暂无扫描目录，请先在设置中添加</p>
        <p v-else>此文件夹为空</p>
        <router-link v-if="breadcrumb.length <= 1" to="/settings/sources" class="go-settings">去添加 →</router-link>
      </div>

      <div v-else class="browse-grid">
        <FolderCard v-for="folder in folders" :key="'f-' + folder.path"
          :folder="folder" :source-id="sourceId" @navigate="onFolderClick" />
        <VideoCard v-for="video in sortedVideos" :key="'v-' + video.id" :video="video" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { browse, prioritizeMetadata } from '@/api';
import FolderCard from '@/components/FolderCard.vue';
import VideoCard from '@/components/VideoCard.vue';

const route = useRoute();
const router = useRouter();
const loading = ref(true);
const folders = ref([]);
const videos = ref([]);
const sortedVideos = ref([]);
const breadcrumb = ref([]);
const sourceId = ref(null);
const sortBy = ref('file_name');
const sortOrder = ref('asc');

async function loadBrowse() {
  loading.value = true;
  try {
    const params = {};
    if (route.params.sourceId) {
      params.source_id = route.params.sourceId;
      sourceId.value = route.params.sourceId;
      if (route.params.path) params.folder = route.params.path;
    }
    const data = await browse(params);
    if (data.type === 'sources' && data.items) {
      folders.value = data.items.map(item => ({ ...item, isSource: true }));
      videos.value = [];
    } else {
      folders.value = data.folders || [];
      videos.value = data.videos || [];
      sortedVideos.value = [...videos.value];
      applySort();
      // Prioritize metadata scanning for videos in this folder
      const videoIds = videos.value.filter(v => !v.duration).map(v => v.id);
      if (videoIds.length > 0) {
        prioritizeMetadata(videoIds).catch(() => {});
      }
    }
    breadcrumb.value = data.breadcrumb || [];
  } catch (err) {
    console.error('Browse failed:', err);
  } finally {
    loading.value = false;
  }
}

function applySort() {
  const order = sortOrder.value === 'asc' ? 1 : -1;
  sortedVideos.value = [...videos.value].sort((a, b) => {
    let va, vb;
    switch (sortBy.value) {
      case 'file_name': va = a.file_name?.toLowerCase(); vb = b.file_name?.toLowerCase(); break;
      case 'created_at': va = a.created_at || ''; vb = b.created_at || ''; break;
      case 'file_size': va = a.file_size || 0; vb = b.file_size || 0; break;
      case 'duration': va = a.duration || 0; vb = b.duration || 0; break;
      default: va = a.file_name; vb = b.file_name;
    }
    if (typeof va === 'string') return va.localeCompare(vb) * order;
    return (va - vb) * order;
  });
}

function toggleOrder() {
  sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc';
  applySort();
}

function onFolderClick(folder) {
  const openInNewTab = localStorage.getItem('openInNewTab') === 'true';
  const path = folder.isSource ? `/browse/${folder.id}` : `/browse/${sourceId.value}/${folder.path}`;
  if (openInNewTab) {
    window.open(path, '_blank');
  } else {
    router.push(path);
  }
}

function goToCrumb(index) {
  if (index === 0) router.push('/browse');
  else {
    const crumb = breadcrumb.value[index];
    router.push(crumb.path === null ? `/browse/${sourceId.value}` : `/browse/${sourceId.value}/${crumb.path}`);
  }
}

onMounted(loadBrowse);
watch(() => route.params, loadBrowse);
</script>

<style scoped>
.browse-page {
  padding: 24px;
  min-height: 100vh;
}
.page-header h1 { font-size: 26px; font-weight: 700; margin-bottom: 8px; }
.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px 0 20px;
  font-size: 14px;
}
.breadcrumb-link {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 14px;
  transition: all 0.2s;
}
.breadcrumb-link:hover { color: var(--accent); background: var(--bg-hover); }
.breadcrumb-link.active { color: var(--text-primary); font-weight: 500; cursor: default; }
.breadcrumb-link.active:hover { background: transparent; }
.breadcrumb-sep { color: var(--text-secondary); font-size: 14px; }
.sort-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.sort-group {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 10px;
}
.sort-label { font-size: 12px; color: var(--text-secondary); }
.sort-select {
  background: transparent; border: none; color: var(--text-primary);
  font-size: 13px; outline: none; cursor: pointer; padding: 4px;
}
.sort-select option { background: var(--bg-card-solid); color: var(--text-primary); }
.sort-order-btn {
  background: transparent; border: none; color: var(--text-secondary);
  cursor: pointer; font-size: 16px; padding: 2px 4px; transition: color 0.2s;
}
.sort-order-btn:hover { color: var(--accent); }
.sort-count { font-size: 13px; color: var(--text-secondary); }
.browse-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}
@media (max-width: 1200px) {
  .browse-grid { grid-template-columns: repeat(4, 1fr); }
}
@media (max-width: 900px) {
  .browse-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 600px) {
  .browse-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 400px) {
  .browse-grid { grid-template-columns: repeat(1, 1fr); }
}

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .browse-page { padding: 16px; }
  .page-header h1 { font-size: 22px; }
}
@media (max-width: 480px) {
  .browse-page { padding: 12px; }
}
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 40vh;
  gap: 12px;
  color: var(--text-secondary);
}
.loading-spinner {
  width: 36px; height: 36px;
  border: 3px solid var(--border-color);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 24px;
  gap: 12px;
  color: var(--text-secondary);
  border-radius: 16px;
  max-width: 400px;
  margin: 60px auto;
}
.empty-icon { font-size: 48px; }
.go-settings { color: var(--accent); text-decoration: none; font-size: 14px; margin-top: 8px; }
.go-settings:hover { text-decoration: underline; }
</style>
