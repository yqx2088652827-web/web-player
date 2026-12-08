<template>
  <div class="detail-page" v-if="video">
    <!-- 16:9 Hero banner with thumbnail -->
    <div class="detail-hero">
      <div class="hero-backdrop" :style="{ backgroundImage: `url(${backdropUrl})` }">
        <div class="hero-overlay"></div>
      </div>
      <div class="hero-content">
        <div class="hero-poster">
          <img :src="heroPoster" :alt="displayTitle" class="hero-img" @error="onHeroError" />
        </div>
        <div class="hero-info">
          <h1 class="detail-title">{{ displayTitle }}</h1>
          <h2 v-if="video.title_origin && video.title_origin !== displayTitle" class="detail-origin-title">
            {{ video.title_origin }}
          </h2>
          <div class="detail-meta">
            <span v-if="video.year" class="meta-tag">{{ video.year }}</span>
            <span v-if="video.duration" class="meta-tag">{{ formatDuration(video.duration) }}</span>
            <span v-if="video.media_type === 'tv'" class="meta-tag tv">剧集</span>
            <span v-else-if="video.media_type === 'movie'" class="meta-tag movie">电影</span>
            <span v-if="video.rating" class="meta-tag rating">⭐ {{ video.rating.toFixed(1) }}</span>
          </div>
          <div v-if="video.genre && video.genre.length" class="detail-genres">
            <span v-for="g in video.genre" :key="g" class="genre-tag">{{ g }}</span>
          </div>
          <p v-if="video.plot" class="detail-plot">{{ video.plot }}</p>
          <div v-if="video.director && video.director.length" class="detail-crew">
            <span class="crew-label">导演：</span><span>{{ video.director.join(' / ') }}</span>
          </div>
          <div v-if="video.cast && video.cast.length" class="detail-crew">
            <span class="crew-label">演员：</span><span>{{ video.cast.slice(0, 5).join(' / ') }}</span>
          </div>
          <div class="detail-actions">
            <router-link :to="`/play/${video.id}`" class="btn-play">▶ 播放</router-link>
            <button class="btn-fav" @click="handleFavorite" :class="{ favorited: video.favorited }">
              {{ video.favorited ? '⭐ 已收藏' : '☆ 收藏' }}
            </button>
            <button class="btn-playlist" @click="handleAddToPlaylist">➕ 播放列表</button>
            <button class="btn-scrape" @click="handleScrape" :disabled="scraping">
              {{ scraping ? '刮削中...' : (video.scraped_at ? '🔄 重新刮削' : '📥 刮削元数据') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Detailed file info -->
    <div class="detail-section">
      <h3 class="section-title">文件信息</h3>
      <div class="file-info-grid">
        <div class="info-card">
          <div class="info-icon">📁</div>
          <div class="info-content">
            <span class="info-label">所在文件夹</span>
            <span class="info-value" :title="video.folder_path">{{ folderName }}</span>
          </div>
        </div>
        <div class="info-card">
          <div class="info-icon">⏱️</div>
          <div class="info-content">
            <span class="info-label">视频时长</span>
            <span class="info-value">{{ formatDuration(video.duration) }}</span>
          </div>
        </div>
        <div class="info-card" v-if="video.width">
          <div class="info-icon">📺</div>
          <div class="info-content">
            <span class="info-label">分辨率</span>
            <span class="info-value">{{ video.width }} × {{ video.height }}</span>
          </div>
        </div>
        <div class="info-card" v-if="video.fps">
          <div class="info-icon">🎞️</div>
          <div class="info-content">
            <span class="info-label">帧率</span>
            <span class="info-value">{{ video.fps }} fps</span>
          </div>
        </div>
        <div class="info-card" v-if="video.codec">
          <div class="info-icon">⚙️</div>
          <div class="info-content">
            <span class="info-label">视频编码</span>
            <span class="info-value">{{ video.codec.toUpperCase() }}</span>
          </div>
        </div>
        <div class="info-card">
          <div class="info-icon">💾</div>
          <div class="info-content">
            <span class="info-label">文件大小</span>
            <span class="info-value">{{ formatSize(video.file_size) }}</span>
          </div>
        </div>
        <div class="info-card">
          <div class="info-icon">📄</div>
          <div class="info-content">
            <span class="info-label">格式</span>
            <span class="info-value">{{ (video.format || '').toUpperCase() }}</span>
          </div>
        </div>
        <div class="info-card" v-if="video.audio_codec">
          <div class="info-icon">🔊</div>
          <div class="info-content">
            <span class="info-label">音频编码</span>
            <span class="info-value">{{ video.audio_codec.toUpperCase() }}{{ video.audio_channels ? ' · ' + video.audio_channels + 'ch' : '' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Full path -->
    <div class="detail-section">
      <div class="full-path"><span class="info-label">完整路径</span><span class="info-value">{{ video.file_path }}</span></div>
    </div>
  </div>
  <div v-else-if="loading" class="loading-state">
    <div class="loading-spinner"></div><span>加载中...</span>
  </div>
  <div v-else class="loading-state">
    <p>视频未找到</p>
    <router-link to="/" class="back-link">返回媒体库</router-link>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, inject } from 'vue';
import { useRoute } from 'vue-router';
import { getVideo, scrapeVideo, getThumbnailUrl, toggleFavorite, addToPlaylist } from '@/api';

const route = useRoute();
const showToast = inject('showToast');
const video = ref(null);
const loading = ref(true);
const scraping = ref(false);

const displayTitle = computed(() => {
  if (!video.value) return '';
  return video.value.title_cn || video.value.title_origin || video.value.file_name?.replace(/\.[^.]+$/, '');
});

const posterUrl = computed(() => {
  if (!video.value) return '';
  // TMDB poster first, then thumbnail, then empty
  return video.value.poster_url || getThumbnailUrl(video.value.id);
});

const heroPoster = ref('');

function updateHeroPoster() {
  if (!video.value) { heroPoster.value = '/fallback.jpg'; return; }
  heroPoster.value = video.value.poster_url || getThumbnailUrl(video.value.id);
}

function onHeroError() {
  heroPoster.value = '/fallback.jpg';
}

const backdropUrl = computed(() => {
  if (!video.value) return '';
  return video.value.backdrop_url || video.value.poster_url || '/api/background/random';
});

const folderName = computed(() => {
  if (!video.value?.folder_path) return '未知';
  const parts = video.value.folder_path.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || video.value.folder_path;
});

function formatDuration(seconds) {
  if (!seconds) return '未知';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatSize(bytes) {
  if (!bytes) return '未知';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size.toFixed(1)} ${units[i]}`;
}

async function handleFavorite() {
  try {
    const result = await toggleFavorite(video.value.id);
    video.value.favorited = result.favorited;
    showToast(result.favorited ? '已收藏' : '已取消收藏', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleAddToPlaylist() {
  try {
    const result = await addToPlaylist(video.value.id);
    showToast('已添加到播放列表', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleScrape() {
  scraping.value = true;
  try {
    const result = await scrapeVideo(video.value.id);
    if (result.success) {
      showToast('刮削成功！', 'success');
      const data = await getVideo(route.params.id);
      video.value = data.video;
      updateHeroPoster();
    } else {
      showToast(result.message || '未找到匹配的元数据', 'warning');
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    scraping.value = false;
  }
}

onMounted(async () => {
  try {
    const data = await getVideo(route.params.id);
    video.value = data.video;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.detail-page { min-height: 100vh; }

/* ─── 16:9 Hero ─── */
.detail-hero {
  position: relative;
  overflow: hidden;
}
.hero-backdrop {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  filter: blur(4px);
  transform: scale(1.02);
}
.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,0.2) 0%, var(--bg-primary) 100%);
}
.hero-content {
  position: relative;
  display: flex;
  gap: 32px;
  padding: 40px 24px;
  max-width: 1200px;
  margin: 0 auto;
  align-items: flex-end;
}
.hero-poster {
  flex-shrink: 0;
  width: 320px;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  aspect-ratio: 16 / 9;
  background: var(--bg-card-solid);
}
.hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.hero-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
}
.hero-info {
  flex: 1;
  padding-bottom: 8px;
}
.detail-title { font-size: 28px; font-weight: 700; margin-bottom: 4px; }
.detail-origin-title { font-size: 16px; color: var(--text-secondary); font-weight: 400; margin-bottom: 10px; }
.detail-meta { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.meta-tag {
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 12px;
  background: rgba(255,255,255,0.08);
  color: var(--text-secondary);
}
.meta-tag.tv { background: rgba(0,161,214,0.2); color: var(--accent); }
.meta-tag.movie { background: rgba(255,145,0,0.2); color: var(--warning); }
.meta-tag.rating { background: rgba(255,214,0,0.15); color: var(--rating); }
.detail-genres { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
.genre-tag {
  padding: 3px 10px;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  font-size: 12px;
  color: var(--text-secondary);
}
.detail-plot {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
  margin-bottom: 12px;
  max-width: 600px;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.detail-crew {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 4px;
}
.crew-label { color: var(--text-primary); font-weight: 500; }
.detail-actions { display: flex; gap: 10px; margin-top: 16px; }
.btn-fav {
  padding: 10px 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
}
.btn-fav:hover { border-color: var(--rating); color: var(--rating); }
.btn-fav.favorited { background: rgba(255,214,0,0.12); border-color: var(--rating); color: var(--rating); }
.btn-playlist {
  padding: 10px 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
}
.btn-playlist:hover { border-color: var(--success); color: var(--success); }
.btn-play, .btn-scrape {
  padding: 10px 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.2s;
}
.btn-play { background: var(--accent); color: #fff; border: none; }
.btn-play:hover { background: var(--accent-hover); }
.btn-scrape { background: transparent; border: 1px solid var(--border-color); color: var(--text-secondary); }
.btn-scrape:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.btn-scrape:disabled { opacity: 0.5; cursor: not-allowed; }

/* ─── File Info Cards ─── */
.detail-section {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}
.section-title { font-size: 18px; font-weight: 600; margin-bottom: 16px; }
.file-info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
.info-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  backdrop-filter: blur(10px);
}
.info-icon { font-size: 20px; flex-shrink: 0; }
.info-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.info-label { font-size: 11px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; }
.info-value { font-size: 14px; color: var(--text-primary); word-break: break-all; }
.full-path {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  background: var(--bg-card);
  border-radius: 10px;
  font-size: 12px;
}

/* ─── Loading ─── */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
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
.back-link { color: var(--accent); text-decoration: none; margin-top: 8px; }
.back-link:hover { text-decoration: underline; }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .hero-content {
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 24px 16px;
    gap: 20px;
  }
  .hero-poster { width: min(280px, 70vw); }
  .hero-info { padding-bottom: 0; }
  .detail-title { font-size: 22px; }
  .detail-origin-title { font-size: 14px; }
  .detail-meta { justify-content: center; }
  .detail-genres { justify-content: center; }
  .detail-plot { max-width: 100%; margin-left: auto; margin-right: auto; }
  .detail-crew { text-align: center; }
  .detail-actions {
    justify-content: center;
    flex-wrap: wrap;
  }
  .btn-fav, .btn-playlist, .btn-play, .btn-scrape {
    padding: 8px 16px;
    font-size: 13px;
  }
  .detail-section { padding: 16px; }
  .file-info-grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
}
@media (max-width: 480px) {
  .hero-poster { width: min(200px, 60vw); }
  .detail-title { font-size: 20px; }
  .hero-content { padding: 16px 12px; gap: 16px; }
  .detail-section { padding: 12px; }
  .section-title { font-size: 16px; }
  .file-info-grid { grid-template-columns: 1fr; }
  .detail-actions { gap: 8px; }
  .btn-fav, .btn-playlist, .btn-play, .btn-scrape {
    padding: 6px 12px;
    font-size: 12px;
    flex: 1;
  }
}
</style>
