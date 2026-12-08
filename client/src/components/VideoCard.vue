<template>
  <div class="video-card glass" @click="handleClick">
    <div class="card-poster">
      <img
        :src="posterSrc"
        :alt="displayTitle"
        loading="lazy"
        @error="onPosterError"
        class="card-img"
      />
      <div class="card-overlay">
        <span class="play-icon">▶</span>
      </div>
      <div class="card-badges">
        <span v-if="video.rating && video.rating > 0" class="badge rating">
          ⭐ {{ video.rating.toFixed(1) }}
        </span>
        <span v-if="video.media_type === 'tv'" class="badge tv">剧集</span>
        <span v-if="video.progress" class="badge progress">
          {{ progressPercent }}%
        </span>
      </div>
    </div>
    <div class="card-info">
      <h3 class="card-title" :title="displayTitle">{{ displayTitle }}</h3>
      <div class="card-meta">
        <span class="meta-folder" v-if="video.folder_path" :title="video.folder_path">
          {{ getFolderName(video.folder_path) }}
        </span>
        <span class="meta-spacer"></span>
        <span v-if="video.year">{{ video.year }}</span>
        <span v-if="video.duration">{{ formatDuration(video.duration) }}</span>
        <span v-if="video.file_size && !video.year && !video.duration">
          {{ formatSize(video.file_size) }}
        </span>
        <span v-if="video.media_type === 'tv' && video.season">
          S{{ video.season }}{{ video.episode ? 'E' + video.episode : '' }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getThumbnailUrl } from '@/api';

const router = useRouter();
const props = defineProps({
  video: { type: Object, required: true },
});

const posterFailed = ref(false);

const displayTitle = computed(() => {
  return props.video.title_cn || props.video.title_origin || props.video.file_name?.replace(/\.[^.]+$/, '');
});

const detailLink = computed(() => `/movie/${props.video.id}`);
const thumbnailUrl = computed(() => getThumbnailUrl(props.video.id));
const posterSrc = ref('');

function updatePosterSrc() {
  if (props.video.poster_url) {
    posterSrc.value = props.video.poster_url;
  } else {
    posterSrc.value = getThumbnailUrl(props.video.id);
  }
}

function onPosterError() {
  // Fallback to default image
  posterSrc.value = '/fallback.jpg';
}

function handleClick() {
  const openInNewTab = localStorage.getItem('openInNewTab') === 'true';
  const playInNewTab = localStorage.getItem('playInNewTab') === 'true';
  // 仅播放页新标签: 直接跳到播放页 /play/:id
  // 全局新标签: 跳转到详情页 /movie/:id
  const link = playInNewTab ? `/play/${props.video.id}` : detailLink.value;
  if (openInNewTab || playInNewTab) {
    window.open(link, '_blank');
  } else {
    router.push(link);
  }
}

const progressPercent = computed(() => {
  if (!props.video.progress || !props.video.duration) return 0;
  return Math.round(props.video.progress / props.video.duration * 100);
});

function formatDuration(seconds) {
  if (!seconds) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h${m}m` : `${m}min`;
}

function getFolderName(folderPath) {
  if (!folderPath) return '';
  const parts = folderPath.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || folderPath;
}

function formatSize(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size.toFixed(1)} ${units[i]}`;
}

onMounted(() => {
  updatePosterSrc();
});
</script>

<style scoped>
.video-card {
  display: block;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1),
              box-shadow 0.25s ease;
  color: inherit;
  transform: translateZ(0);
}
.video-card:hover {
  transform: translateY(-6px) scale(1.02);
  box-shadow: var(--shadow-card);
}
.video-card:hover .card-overlay { opacity: 1; }

/* Touch devices: always show play overlay, disable hover animations */
@media (hover: none) and (pointer: coarse) {
  .video-card:hover { transform: none; box-shadow: none; }
  .card-overlay { opacity: 1; background: rgba(0,0,0,0.25); backdrop-filter: blur(2px); }
  .play-icon { width: 44px; height: 44px; font-size: 16px; }
}
.card-poster {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--bg-card-solid);
  overflow: hidden;
}
.card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.card-overlay {
  position: absolute;
  inset: 0;
  background: var(--overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.25s;
  backdrop-filter: blur(4px);
}
.play-icon {
  width: 48px;
  height: 48px;
  background: var(--accent);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: #fff;
  box-shadow: 0 4px 16px rgba(0,0,0,0.3);
}
.card-badges {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.badge {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  backdrop-filter: blur(8px);
}
.badge.rating { background: rgba(255,214,0,0.85); color: #000; }
.badge.tv { background: rgba(0,161,214,0.85); color: #fff; }
.badge.progress { background: rgba(0,200,83,0.85); color: #000; margin-left: auto; }
.card-info {
  padding: 10px 12px 12px;
}
.card-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--text-primary);
}
.card-meta {
  display: flex;
  gap: 6px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
  align-items: center;
}
.meta-folder {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100px;
  opacity: 0.65;
  font-size: 11px;
}
.meta-spacer {
  flex: 1;
  min-width: 4px;
}
</style>
