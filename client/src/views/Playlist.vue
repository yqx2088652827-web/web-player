<template>
  <div class="playlist-page">
    <header class="page-header">
      <div class="header-row">
        <h1>📋 播放列表</h1>
        <button v-if="items.length > 0" class="btn-clear" @click="handleClear">清空列表</button>
      </div>
      <span v-if="items.length > 0" class="count">{{ items.length }} 个视频</span>
    </header>

    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div><span>加载中...</span>
    </div>

    <div v-else-if="items.length === 0" class="empty-state glass">
      <span class="empty-icon">📋</span>
      <p>播放列表为空</p>
      <p class="hint">在视频详情页点击「➕ 播放列表」添加视频</p>
    </div>

    <div v-else class="playlist-items">
      <div v-for="(item, idx) in items" :key="item.id"
        class="playlist-item glass" @click="play(item.id)">
        <span class="item-idx">{{ idx + 1 }}</span>
        <div class="item-poster">
          <img :src="item.poster_url || getThumbnailUrl(item.id)" :alt="item.file_name"
            loading="lazy" @error="e => e.target.style.display='none'" />
        </div>
        <div class="item-info">
          <div class="item-title">{{ item.title_cn || item.title_origin || item.file_name?.replace(/\.[^.]+$/, '') }}</div>
          <div class="item-meta">
            <span v-if="item.duration">{{ formatDuration(item.duration) }}</span>
            <span v-if="item.file_size">{{ formatSize(item.file_size) }}</span>
          </div>
        </div>
        <button class="btn-remove" @click.stop="handleRemove(item.id)" title="移除">✕</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getPlaylist, removeFromPlaylist, clearPlaylist, getThumbnailUrl } from '@/api';

const router = useRouter();
const items = ref([]);
const loading = ref(true);

function formatDuration(seconds) {
  if (!seconds) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}`;
  return `${m}:${Math.floor(seconds % 60)}`;
}

function formatSize(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0; let size = bytes;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size.toFixed(1)} ${units[i]}`;
}

function play(id) {
  router.push(`/play/${id}?from=playlist`);
}

async function handleRemove(videoId) {
  try {
    await removeFromPlaylist(videoId);
    items.value = items.value.filter(i => i.id !== videoId);
  } catch {}
}

async function handleClear() {
  try {
    await clearPlaylist();
    items.value = [];
  } catch {}
}

onMounted(async () => {
  try {
    const data = await getPlaylist();
    items.value = data.items || [];
  } catch {} finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.playlist-page {
  padding: 24px;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.page-header {
  margin-bottom: 20px;
  width: 100%;
  max-width: 70%;
}
.header-row { display: flex; align-items: center; justify-content: space-between; }
.page-header h1 { font-size: 26px; font-weight: 700; }
.btn-clear {
  padding: 6px 16px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}
.btn-clear:hover { border-color: var(--danger); color: var(--danger); }
.count { font-size: 14px; color: var(--text-secondary); }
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
  gap: 8px;
  color: var(--text-secondary);
  border-radius: 16px;
  max-width: 400px;
  margin: 60px auto;
}
.empty-icon { font-size: 48px; }
.hint { font-size: 13px; opacity: 0.6; }
.playlist-items { display: flex; flex-direction: column; gap: 8px; width: 70%; }
.playlist-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.playlist-item:hover { transform: translateX(4px); }
.item-idx {
  width: 28px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
}
.item-poster {
  width: 100px;
  min-height: 56px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--bg-card-solid);
}
.item-poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
.item-info { flex: 1; min-width: 0; }
.item-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.item-meta {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}
.btn-remove {
  background: none;
  border: none;
  font-size: 14px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  color: var(--text-secondary);
  opacity: 0;
  transition: all 0.15s;
  flex-shrink: 0;
}
.playlist-item:hover .btn-remove { opacity: 1; }
.btn-remove:hover { color: var(--danger); background: rgba(229,57,53,0.1); }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .playlist-page { padding: 16px; }
  .page-header { max-width: 100%; }
  .page-header h1 { font-size: 22px; }
  .playlist-items { width: 100%; }
  .item-poster { width: 72px; min-height: 40px; }
  .item-idx { width: 24px; font-size: 12px; }
  .item-title { font-size: 14px; }
  .btn-remove { opacity: 1; }
}
@media (max-width: 480px) {
  .playlist-page { padding: 12px; }
  .playlist-item { padding: 8px 10px; gap: 8px; }
  .item-poster { width: 60px; min-height: 34px; }
  .item-title { font-size: 13px; }
  .item-meta { font-size: 11px; gap: 6px; }
}
</style>
