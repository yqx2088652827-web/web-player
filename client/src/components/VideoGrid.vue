<template>
  <div class="video-grid-container">
    <div v-if="title" class="grid-header">
      <h2 class="grid-title">{{ title }}</h2>
      <span v-if="videos.length" class="grid-count">{{ videos.length }} 个视频</span>
    </div>
    <div v-if="loading" class="grid-loading">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>
    <div v-else-if="videos.length === 0" class="grid-empty">
      <span class="empty-icon">📁</span>
      <p>{{ emptyText }}</p>
    </div>
    <div v-else class="video-grid">
      <VideoCard v-for="video in videos" :key="video.id" :video="video" />
    </div>
  </div>
</template>

<script setup>
import VideoCard from './VideoCard.vue';

defineProps({
  videos: { type: Array, default: () => [] },
  title: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无视频，请先添加扫描目录并扫描' },
});
</script>

<style scoped>
.video-grid-container {
  padding: 20px 24px;
}
@media (max-width: 768px) {
  .video-grid-container { padding: 16px; }
}
@media (max-width: 480px) {
  .video-grid-container { padding: 12px; }
}
.grid-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 20px;
}
.grid-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
}
.grid-count {
  font-size: 14px;
  color: var(--text-secondary);
}
.video-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}
@media (max-width: 1200px) {
  .video-grid { grid-template-columns: repeat(4, 1fr); }
}
@media (max-width: 900px) {
  .video-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 600px) {
  .video-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 400px) {
  .video-grid { grid-template-columns: repeat(1, 1fr); }
}
.grid-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 16px;
  color: var(--text-secondary);
}
.loading-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--border-color);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.grid-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 12px;
  color: var(--text-secondary);
}
.empty-icon { font-size: 48px; }
</style>
