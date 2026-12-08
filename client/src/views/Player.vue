<template>
  <div class="player-page" @keydown="handleKeydown" tabindex="0" ref="pageRef">
    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div><span>加载中...</span>
    </div>

    <template v-else-if="video">
      <div class="player-layout">
        <!-- Left: Player -->
        <div class="player-main">
          <div class="player-wrapper" ref="playerRef">
            <video
              ref="videoRef"
              class="custom-video-player"
              :src="streamUrl"
              @loadedmetadata="onLoadedMetadata"
              @timeupdate="onTimeUpdate"
              @ended="onEnded"
              @click="togglePlay"
              @volumechange="onVolumeChange"
              controls
            ></video>

            <!-- Loading overlay while video loads -->
            <div v-if="videoLoading" class="video-loading-overlay">
              <div class="loading-spinner"></div>
              <span>加载视频...</span>
            </div>

            <!-- Volume overlay (center of player) -->
            <transition name="vol-fade">
              <div v-if="showVolumeOverlay" class="volume-overlay">
                <span class="vol-icon">{{ muted ? '🔇' : volume > 0.5 ? '🔊' : '🔉' }}</span>
                <div class="vol-bar-wrap">
                  <div class="vol-track">
                    <div class="vol-fill" :style="{ width: (muted ? 0 : volume * 100) + '%' }"></div>
                  </div>
                </div>
                <span class="vol-pct">{{ muted ? '静音' : Math.round(volume * 100) + '%' }}</span>
              </div>
            </transition>

          </div>

          <!-- Resume prompt -->
          <div v-if="showResume" class="resume-bar glass">
            <span class="resume-text">检测到上次观看到 {{ formatDuration(savedProgress) }}</span>
            <button class="resume-btn" @click="resumePlay">▶ 续播</button>
            <button class="restart-btn" @click="startOver">从头开始</button>
            <button class="close-resume" @click="showResume = false">✕</button>
          </div>

          <!-- Player controls bar -->
          <div class="controls-bar">
            <div class="ctrl-left">
              <button class="ctrl-btn" @click="togglePlay" :title="isPlaying ? '暂停' : '播放'">
                {{ isPlaying ? '⏸' : '▶️' }}
              </button>
              <span class="time-display">{{ formatDuration(currentTime) }} / {{ formatDuration(duration) }}</span>
            </div>
            <div class="ctrl-center">
              <!-- Speed -->
              <select v-model="playbackSpeed" class="speed-select" @change="setSpeed(playbackSpeed)">
                <option v-for="sp in speeds" :key="sp" :value="sp">{{ sp }}x</option>
              </select>
            </div>
            <div class="ctrl-right">
              <button class="ctrl-btn" @click="handleAddToPlaylist" title="添加到播放列表">➕</button>
              <label class="ctrl-label">播完</label>
              <select v-model="endMode" class="speed-select" @change="onEndModeChange">
                <option value="stop">⏹️ 暂停</option>
                <option value="loop">🔁 循环</option>
                <option value="next">⏭️ 续播</option>
              </select>
            </div>
          </div>

          <!-- Video info -->
          <div class="player-info">
            <div class="info-header">
              <h1 class="video-title">{{ displayTitle }}</h1>
              <button class="fav-btn" @click="handleFavorite" :class="{ favorited: favorited }">
                {{ favorited ? '⭐' : '☆' }}
              </button>
            </div>
            <div class="video-meta">
              <span v-if="video.year">{{ video.year }}</span>
              <span v-if="video.duration">{{ formatDuration(video.duration) }}</span>
              <span v-if="video.rating">⭐ {{ video.rating.toFixed(1) }}</span>
              <span v-if="video.width && video.height">{{ video.width }}×{{ video.height }}</span>
              <span v-if="video.fps">{{ video.fps }}fps</span>
              <span v-if="video.codec">{{ video.codec.toUpperCase() }}</span>
            </div>
          </div>
        </div>

        <!-- Right: Playlist (from playlist page) or Recommendations -->
        <aside class="player-sidebar">
          <template v-if="fromPlaylist">
            <div class="sidebar-title-row">
              <h3 class="recommend-title">📋 播放列表</h3>
              <button class="playlist-link" @click="$router.push('/playlist')" title="管理播放列表">管理</button>
            </div>
            <div v-if="playlistItems.length === 0" class="recommend-empty">播放列表为空</div>
            <div v-else class="recommend-list playlist-mode">
              <div v-for="(item, idx) in playlistItems" :key="item.id"
                class="recommend-item" :class="{ active: item.id == video?.id }"
                @click="switchVideo(item.id)">
                <span class="playlist-idx">{{ idx + 1 }}</span>
                <div class="rec-poster">
                  <img :src="item.poster_url || getThumbnailUrl(item.id)" :alt="item.file_name"
                    loading="lazy" @error="e => e.target.style.display='none'" />
                </div>
                <div class="rec-info">
                  <div class="rec-title">{{ item.title_cn || item.title_origin || item.file_name?.replace(/\.[^.]+$/, '') }}</div>
                </div>
                <button class="remove-btn" @click.stop="handleRemove(item.id)" title="移除">✕</button>
              </div>
            </div>
          </template>
          <template v-else>
            <h3 class="recommend-title">推荐视频</h3>
            <div v-if="recommendations.length === 0" class="recommend-empty">暂无推荐</div>
            <div v-else class="recommend-list">
              <div v-for="rec in recommendations" :key="rec.id"
                class="recommend-item" :class="{ active: rec.id == video.id }"
                @click="switchVideo(rec.id)">
                <div class="rec-poster">
                  <img :src="recThumbUrl(rec)" :alt="rec.file_name"
                    loading="lazy" @error="e => e.target.src = '/fallback.jpg'" class="rec-poster-img" />
                </div>
                <div class="rec-info">
                  <div class="rec-title">{{ rec.title_cn || rec.title_origin || rec.file_name?.replace(/\.[^.]+$/, '') }}</div>
                  <div class="rec-meta">
                    <span v-if="rec.year">{{ rec.year }}</span>
                    <span v-if="rec.duration">{{ formatDuration(rec.duration) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- Chapters -->
          <div v-if="chapters.length > 0" class="chapters-section">
            <h3 class="recommend-title" style="margin-top:16px">📑 章节</h3>
            <div class="chapters-list">
              <div v-for="ch in chapters" :key="ch.id"
                class="chapter-item" @click="seekTo(ch.start_time)"
                :class="{ active: currentTime >= ch.start_time && currentTime < (ch.end_time || ch.start_time + 1) }">
                <span class="chapter-idx">{{ ch.chapter_index + 1 }}</span>
                <span class="chapter-time">{{ formatDuration(ch.start_time) }}</span>
                <span class="chapter-title">{{ ch.title }}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getVideo, getStreamUrl, getRecommendations, updateProgress, toggleFavorite, getThumbnailUrl, getPlaylist, removeFromPlaylist, addToPlaylist, getChapters } from '@/api';

const route = useRoute();
const router = useRouter();
const fromPlaylist = computed(() => route.query.from === 'playlist');
const showToast = inject('showToast');

const video = ref(null);
const loading = ref(true);
const recommendations = ref([]);
const playlistItems = ref([]);
const chapters = ref([]);
const videoRef = ref(null);
const pageRef = ref(null);

// Volume
const volume = ref(parseFloat(localStorage.getItem('player_volume') || '1'));
const muted = ref(false);
const showVolumeOverlay = ref(false);
const volumeReady = ref(false);
let volumeTimer = null;

// Playback
const playbackSpeed = ref(parseFloat(localStorage.getItem('player_speed') || '1'));
const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const videoLoading = ref(false);
const savedProgress = ref(0);
const showResume = ref(false);

// End mode: 'stop' | 'loop' | 'next'
const endMode = ref(localStorage.getItem('player_endmode') || 'stop');
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

const displayTitle = computed(() => {
  if (!video.value) return '';
  return video.value.title_cn || video.value.title_origin || video.value.file_name?.replace(/\.[^.]+$/, '');
});

const streamUrl = computed(() => {
  if (!video.value) return '';
  return getStreamUrl(video.value.id);
});

const favorited = ref(false);

function recThumbUrl(rec) {
  return rec.poster_url || getThumbnailUrl(rec.id);
}

function formatDuration(seconds) {
  if (!seconds) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ─── Volume ─────────────────────────────────────────────
function showVolume() {
  showVolumeOverlay.value = true;
  clearTimeout(volumeTimer);
  volumeTimer = setTimeout(() => { showVolumeOverlay.value = false; }, 1500);
}

function setVolume(val) {
  volume.value = Math.max(0, Math.min(1, val));
  muted.value = volume.value === 0;
  localStorage.setItem('player_volume', volume.value);
  const player = videoRef.value;
  if (player) { player.volume = volume.value; player.muted = muted.value; }
  showVolume();
}

function toggleMute() {
  muted.value = !muted.value;
  const player = videoRef.value;
  if (player) { player.muted = muted.value; if (!muted.value) player.volume = volume.value; }
  showVolume();
}

function onVolumeChange() {
  const player = videoRef.value;
  if (!player || !volumeReady.value) return;
  if (!player.muted && player.volume > 0) {
    volume.value = player.volume;
    muted.value = false;
    localStorage.setItem('player_volume', player.volume);
  }
}

// ─── Speed ──────────────────────────────────────────────
function setSpeed(sp) {
  playbackSpeed.value = sp;
  localStorage.setItem('player_speed', sp);
  const player = videoRef.value;
  if (player) player.playbackRate = sp;
}

// ─── End Mode ───────────────────────────────────────────
function onEndModeChange() {
  localStorage.setItem('player_endmode', endMode.value);
}

// ─── Playback ───────────────────────────────────────────
function onLoadedMetadata() {
  const player = videoRef.value;
  if (!player || !video.value) return;

  duration.value = player.duration || 0;
  isPlaying.value = !player.paused;

  // Apply saved speed and volume
  player.playbackRate = playbackSpeed.value;
  player.volume = muted.value ? 0 : volume.value;
  player.muted = muted.value;
  volumeReady.value = true;
  videoLoading.value = false;
  const progressKey = `play_progress_${video.value.id}`;
  const saved = localStorage.getItem(progressKey);
  if (saved) {
    const pos = parseInt(saved, 10);
    if (pos > 5 && pos < (player.duration || Infinity) - 5) {
      savedProgress.value = pos;
      showResume.value = true;
    }
  }
}

function resumePlay() {
  showResume.value = false;
  const player = videoRef.value;
  if (player && savedProgress.value > 0) {
    player.currentTime = savedProgress.value;
    player.play().catch(() => {});
  }
}

function startOver() {
  showResume.value = false;
  localStorage.removeItem(`play_progress_${video.value.id}`);
  const player = videoRef.value;
  if (player) { player.currentTime = 0; player.play().catch(() => {}); }
}

function onTimeUpdate() {
  const player = videoRef.value;
  if (!player || !video.value) return;
  currentTime.value = player.currentTime;
  isPlaying.value = !player.paused;

  const pos = Math.floor(player.currentTime);
  localStorage.setItem(`play_progress_${video.value.id}`, pos);
  if (pos % 30 < 2) {
    updateProgress(video.value.id, pos, false).catch(() => {});
  }
}

function onEnded() {
  if (!video.value) return;

  if (endMode.value === 'loop') {
    const player = videoRef.value;
    if (player) { player.currentTime = 0; player.play().catch(() => {}); }
    return;
  }

  if (endMode.value === 'next') {
    if (fromPlaylist.value) {
      // Play next in playlist
      const idx = playlistItems.value.findIndex(p => p.id == video.value.id);
      if (idx >= 0 && idx < playlistItems.value.length - 1) {
        switchVideo(playlistItems.value[idx + 1].id);
        return;
      }
      if (playlistItems.value.length > 0) {
        switchVideo(playlistItems.value[0].id);
        return;
      }
    } else if (recommendations.value.length > 0) {
      switchVideo(recommendations.value[0].id);
      return;
    }
  }

  // Stop mode (default)
  isPlaying.value = false;
  updateProgress(video.value.id, Math.floor(videoRef.value?.duration || 0), true).catch(() => {});
  localStorage.removeItem(`play_progress_${video.value.id}`);
}

function togglePlay() {
  const player = videoRef.value;
  if (!player) return;
  if (player.paused) { player.play(); isPlaying.value = true; }
  else { player.pause(); isPlaying.value = false; }
}

function handleKeydown(e) {
  const player = videoRef.value;
  if (!player) return;
  if (e.code === 'ArrowLeft') { player.currentTime = Math.max(0, player.currentTime - 10); e.preventDefault(); }
  if (e.code === 'ArrowRight') { player.currentTime = Math.min(player.duration, player.currentTime + 10); e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  if (e.code === 'KeyF') { e.preventDefault(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  if (e.code === 'KeyM') { e.preventDefault(); toggleMute(); }
  if (e.code === 'ArrowUp') { e.preventDefault(); setVolume(volume.value + 0.1); }
  if (e.code === 'ArrowDown') { e.preventDefault(); setVolume(volume.value - 0.1); }
}

function switchVideo(id) {
  router.push({ params: { id: String(id) } });
  loadVideo(id);
}

async function loadVideo(id) {
  loading.value = true;
  videoLoading.value = true;
  showResume.value = false;
  currentTime.value = 0;
  window.scrollTo(0, 0);
  try {
    const promises = [getVideo(id)];
    if (fromPlaylist.value) {
      promises.push(getPlaylist());
    } else {
      promises.push(getRecommendations(id));
    }
    const [videoData, sideData] = await Promise.all(promises);

    video.value = videoData.video;
    favorited.value = !!videoData.video.favorited;

    if (fromPlaylist.value) {
      playlistItems.value = sideData.items || [];
    } else {
      recommendations.value = sideData.recommendations || [];
    }

    // Load chapters
    getChapters(id).then(d => { chapters.value = d.chapters || []; }).catch(() => {});

    await nextTick();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    loading.value = false;
  }
}

async function handleRemove(videoId) {
  try {
    await removeFromPlaylist(videoId);
    playlistItems.value = playlistItems.value.filter(i => i.id !== videoId);
  } catch {}
}

function seekTo(time) {
  const player = videoRef.value;
  if (player) { player.currentTime = time; player.play().catch(() => {}); }
}

async function handleAddToPlaylist() {
  if (!video.value) return;
  try {
    await addToPlaylist(video.value.id);
    showToast('已添加到播放列表', 'success');
    if (fromPlaylist.value) {
      const data = await getPlaylist();
      playlistItems.value = data.items || [];
    }
  } catch (err) { showToast(err.message, 'error'); }
}

async function handleFavorite() {
  if (!video.value) return;
  try {
    const result = await toggleFavorite(video.value.id);
    favorited.value = result.favorited;
    video.value.favorited = result.favorited;
    showToast(result.favorited ? '已收藏' : '已取消收藏', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

onMounted(() => {
  loadVideo(route.params.id);
  document.addEventListener('keydown', handleKeydown);
  pageRef.value?.focus();
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
  clearTimeout(volumeTimer);
  if (video.value && videoRef.value) {
    const pos = Math.floor(videoRef.value.currentTime || 0);
    localStorage.setItem(`play_progress_${video.value.id}`, pos);
    updateProgress(video.value.id, pos, false).catch(() => {});
  }
});
</script>

<style scoped>
.player-page {
  min-height: 100vh;
  background: var(--bg-primary);
  outline: none;
}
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
  border: 3px solid #333;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.player-layout { display: flex; gap: 0; max-width: 1600px; margin: 0 auto; min-height: 100vh; }
.player-main { flex: 1; min-width: 0; }

/* ─── Video Player ─── */
.player-wrapper {
  position: relative;
  width: 100%;
  background: #000;
  aspect-ratio: 16 / 9;
  max-height: 75vh;
}
.custom-video-player {
  width: 100%;
  height: 100%;
  display: block;
  background: #000;
  outline: none;
}

/* ─── Volume Overlay ─── */
.volume-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  background: rgba(0,0,0,0.6);
  backdrop-filter: blur(8px);
  padding: 20px 32px;
  border-radius: 16px;
  pointer-events: none;
  z-index: 10;
}
.vol-icon { font-size: 36px; }
.vol-bar-wrap { width: 120px; }
.vol-track {
  height: 6px;
  background: rgba(255,255,255,0.2);
  border-radius: 3px;
  overflow: hidden;
}
.vol-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
  transition: width 0.1s linear;
}
.vol-pct { font-size: 14px; color: #fff; font-weight: 600; font-variant-numeric: tabular-nums; }
.vol-fade-enter-active, .vol-fade-leave-active { transition: opacity 0.2s; }
.vol-fade-enter-from, .vol-fade-leave-to { opacity: 0; }

/* ─── Video Loading Overlay ─── */
.video-loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #000;
  color: rgba(255,255,255,0.6);
  font-size: 14px;
  z-index: 5;
}

/* ─── Controls Bar ─── */
.controls-bar {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  background: var(--bg-primary);
  gap: 12px;
}
.ctrl-left { display: flex; align-items: center; gap: 8px; flex: 1; }
.ctrl-center { display: flex; align-items: center; }
.ctrl-right { display: flex; align-items: center; gap: 4px; }
.ctrl-btn {
  background: none;
  border: none;
  font-size: 16px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background 0.2s;
  color: var(--text-primary);
}
.ctrl-btn:hover { background: var(--bg-hover); }
.ctrl-btn.active { color: var(--accent); }
.time-display { font-size: 13px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.speed-select {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  outline: none;
}
.speed-select option { background: var(--bg-card-solid); color: var(--text-primary); }
.ctrl-label { font-size: 12px; color: var(--text-secondary); margin-right: 2px; }

/* ─── Resume Bar ─── */
.resume-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  margin: 0 0;
  border-radius: 0;
  background: rgba(0, 161, 214, 0.12);
  border-bottom: 1px solid rgba(0, 161, 214, 0.2);
}
.resume-text { font-size: 13px; color: var(--text-secondary); flex: 1; }
.resume-btn, .restart-btn {
  padding: 5px 14px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}
.resume-btn { background: var(--accent); color: #fff; }
.resume-btn:hover { background: var(--accent-hover); }
.restart-btn { background: transparent; color: var(--text-secondary); border: 1px solid var(--border-color); }
.restart-btn:hover { border-color: var(--text-secondary); }
.close-resume { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; font-size: 14px; padding: 4px; }
.close-resume:hover { color: var(--text-primary); }

/* ─── Player Info ─── */
.player-info { padding: 12px 16px 16px; background: var(--bg-primary); }
.info-header { display: flex; align-items: center; gap: 10px; }
.video-title { font-size: 18px; font-weight: 600; }
.video-meta { display: flex; gap: 10px; font-size: 12px; color: var(--text-secondary); flex-wrap: wrap; margin-top: 6px; }
.fav-btn {
  background: none; border: none; font-size: 20px; cursor: pointer;
  padding: 4px; transition: transform 0.2s; line-height: 1;
}
.fav-btn:hover { transform: scale(1.2); }
.fav-btn.favorited { animation: pop 0.3s ease; }
@keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.3); } 100% { transform: scale(1); } }

/* ─── Sidebar Recommendations ─── */
.player-sidebar {
  width: 360px;
  flex-shrink: 0;
  background: var(--bg-primary);
  border-left: 1px solid var(--border-color);
  padding: 16px;
  overflow-y: auto;
  max-height: 100vh;
}
.sidebar-title-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border-color); }
.playlist-link {
  background: none; border: 1px solid var(--border-color); color: var(--text-secondary);
  font-size: 11px; padding: 2px 8px; border-radius: 6px; cursor: pointer; transition: all 0.2s;
}
.playlist-link:hover { border-color: var(--accent); color: var(--accent); }
.playlist-idx {
  width: 20px; text-align: center; font-size: 11px; color: var(--text-secondary);
  flex-shrink: 0; font-variant-numeric: tabular-nums;
}
.remove-btn {
  background: none; border: none; font-size: 12px; cursor: pointer;
  padding: 2px 4px; border-radius: 4px; color: var(--text-secondary);
  opacity: 0; transition: all 0.15s; flex-shrink: 0;
}
.recommend-item:hover .remove-btn { opacity: 1; }
.remove-btn:hover { color: var(--danger); }
.playlist-mode .recommend-item { padding: 6px 8px; gap: 8px; }
.playlist-mode .rec-poster { width: 80px; min-height: 45px; }
.recommend-title { font-size: 16px; font-weight: 600; }
.recommend-empty { color: var(--text-secondary); font-size: 14px; text-align: center; padding: 40px 0; }
.recommend-list { display: flex; flex-direction: column; gap: 8px; }
.recommend-item {
  display: flex; gap: 10px; padding: 8px; border-radius: 8px;
  cursor: pointer; transition: background 0.2s;
}
.recommend-item:hover { background: var(--bg-hover); }
.recommend-item.active { background: var(--bg-card); border: 1px solid var(--accent); }
.rec-poster {
  width: 120px; min-height: 67px; border-radius: 4px; overflow: hidden;
  flex-shrink: 0; background: var(--bg-card);
}
.rec-poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
.rec-poster-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.rec-poster-fallback { width: 100%; height: 67px; display: flex; align-items: center; justify-content: center; font-size: 24px; }
.rec-info { flex: 1; min-width: 0; }
.rec-title {
  font-size: 13px; line-height: 1.3; display: -webkit-box;
  -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  color: var(--text-primary); margin-bottom: 4px;
}
.rec-meta { display: flex; gap: 8px; font-size: 12px; color: var(--text-secondary); flex-wrap: wrap; }

/* ─── Chapters ─── */
.chapters-list { display: flex; flex-direction: column; gap: 2px; }
.chapter-item {
  display: flex; align-items: center; gap: 6px; padding: 5px 8px;
  border-radius: 6px; cursor: pointer; transition: background 0.15s;
  font-size: 12px;
}
.chapter-item:hover { background: var(--bg-hover); }
.chapter-item.active { background: var(--accent-glass); }
.chapter-idx {
  width: 18px; text-align: center; font-size: 10px; color: var(--text-secondary);
  flex-shrink: 0; font-weight: 600;
}
.chapter-time {
  font-size: 11px; color: var(--accent); flex-shrink: 0;
  font-variant-numeric: tabular-nums; min-width: 48px;
}
.chapter-title {
  flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: var(--text-primary);
}

@media (max-width: 900px) {
  .player-layout { flex-direction: column; }
  .player-sidebar { width: 100%; max-height: none; border-left: none; border-top: 1px solid var(--border-color); }
}
@media (max-width: 768px) {
  .player-wrapper { max-height: 50vh; }
  .controls-bar { flex-wrap: wrap; justify-content: center; gap: 8px; padding: 8px 12px; }
  .ctrl-left { flex: none; width: auto; }
  .player-info { padding: 10px 12px; }
  .video-title { font-size: 16px; }
  .rec-poster { width: 80px; min-height: 45px; }
  .vol-bar-wrap { width: 80px; }
  .vol-icon { font-size: 28px; }
  .volume-overlay { padding: 16px 24px; }
}
@media (max-width: 480px) {
  .player-wrapper { max-height: 40vh; }
  .controls-bar { gap: 6px; padding: 6px 8px; }
  .ctrl-btn { padding: 8px 10px; font-size: 15px; }
  .time-display { font-size: 12px; }
  .speed-select { font-size: 11px; padding: 3px 6px; }
  .vol-bar-wrap { width: 60px; }
  .vol-icon { font-size: 24px; }
  .volume-overlay { padding: 12px 16px; gap: 6px; }
  .vol-pct { font-size: 12px; }
  .resume-bar { flex-wrap: wrap; gap: 8px; padding: 8px 12px; }
  .resume-text { width: 100%; font-size: 12px; }
  .resume-btn, .restart-btn { padding: 4px 10px; font-size: 11px; }
  .video-meta { font-size: 11px; gap: 6px; }
  .player-sidebar { padding: 12px; }
  .recommend-title { font-size: 14px; }
  .rec-title { font-size: 12px; }
  .rec-poster { width: 64px; min-height: 36px; }
  .ctrl-label { font-size: 11px; }
}
</style>
