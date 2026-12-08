<template>
  <div class="favorites-page">
    <header class="page-header">
      <h1>⭐ 我的收藏</h1>
      <span v-if="pagination.total" class="count">{{ pagination.total }} 个视频</span>
    </header>

    <div class="sort-bar" v-if="videos.length > 0">
      <div class="sort-group glass">
        <label class="sort-label">排序</label>
        <select v-model="sortBy" class="sort-select" @change="applySort">
          <option value="created_at">入库时间</option>
          <option value="file_name">名称</option>
          <option value="file_size">大小</option>
          <option value="duration">时长</option>
        </select>
        <button class="sort-order-btn" @click="toggleOrder">{{ sortOrder === 'desc' ? '↓' : '↑' }}</button>
      </div>
      <span class="sort-count">{{ videos.length }} 个视频</span>
    </div>

    <VideoGrid
      :videos="sortedVideos"
      :loading="loading"
      empty-text="还没有收藏的视频，在视频详情页点击 ☆ 即可收藏"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { getFavorites } from '@/api';
import VideoGrid from '@/components/VideoGrid.vue';

const videos = ref([]);
const sortedVideos = ref([]);
const loading = ref(true);
const pagination = ref({ total: 0 });
const sortBy = ref('created_at');
const sortOrder = ref('desc');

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

onMounted(async () => {
  try {
    const data = await getFavorites({ limit: 200 });
    videos.value = data.videos;
    sortedVideos.value = [...videos.value];
    applySort();
    pagination.value = data.pagination;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.favorites-page {
  padding: 24px;
  min-height: 100vh;
}
.page-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 20px;
}
.page-header h1 { font-size: 26px; font-weight: 700; }
.count { font-size: 14px; color: var(--text-secondary); }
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

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .favorites-page { padding: 16px; }
  .page-header h1 { font-size: 22px; }
  .sort-bar { flex-wrap: wrap; gap: 8px; }
}
@media (max-width: 480px) {
  .favorites-page { padding: 12px; }
}
</style>
