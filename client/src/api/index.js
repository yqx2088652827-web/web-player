import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000, // 10s timeout, fast fail if backend is down
});

// Track if backend was ever reachable
let backendEverOnline = false;

// Response interceptor for unified error handling
api.interceptors.response.use(
  response => {
    backendEverOnline = true;
    return response;
  },
  error => {
    let msg = '';

    if (error.code === 'ECONNABORTED') {
      msg = '请求超时，请确认后端服务已启动（server 目录下运行 npm start）';
    } else if (error.code === 'ERR_NETWORK' || !error.response) {
      msg = '无法连接到后端服务，请确认服务器已启动';
      if (!backendEverOnline) {
        msg += '。启动方式：在 server/ 目录执行 npm start';
      } else {
        msg += '，服务可能已断开';
      }
    } else if (error.response) {
      const status = error.response.status;
      if (status === 404) {
        msg = '请求的资源不存在';
      } else if (status >= 500) {
        msg = '服务器内部错误，请查看后端日志';
      } else {
        msg = error.response.data?.error || `请求失败 (${status})`;
      }
    } else {
      msg = error.message || '网络错误';
    }

    console.error('[API Error]', msg, error.config?.url);
    return Promise.reject(new Error(msg));
  }
);

// ─── Videos ─────────────────────────────────────────────
export function getVideos(params = {}) {
  return api.get('/videos', { params }).then(r => r.data);
}

export function getRecentVideos(limit = 20) {
  return api.get('/videos/recent', { params: { limit } }).then(r => r.data);
}

export function getVideo(id) {
  return api.get(`/videos/${id}`).then(r => r.data);
}

export function getStreamUrl(id) {
  return `/api/videos/${id}/stream`;
}

export function getThumbnailUrl(id) {
  return `/api/videos/${id}/thumbnail`;
}

export function getFolders() {
  return api.get('/videos/folders').then(r => r.data);
}

export function updateProgress(id, position, completed = false) {
  return api.post(`/videos/${id}/progress`, { position, completed }).then(r => r.data);
}

export function getRecommendations(id, limit = 20) {
  return api.get(`/videos/${id}/recommend`, { params: { limit } }).then(r => r.data);
}

// ─── Sources ────────────────────────────────────────────
export function getSources() {
  return api.get('/sources').then(r => r.data);
}

export function addSource(data) {
  return api.post('/sources', data).then(r => r.data);
}

export function updateSource(id, data) {
  return api.put(`/sources/${id}`, data).then(r => r.data);
}

export function deleteSource(id) {
  return api.delete(`/sources/${id}`).then(r => r.data);
}

export function scanSource(id) {
  return api.post(`/sources/${id}/scan`).then(r => r.data);
}

// ─── Scan ───────────────────────────────────────────────
export function scanAll() {
  return api.post('/scan').then(r => r.data);
}

export function getScanStatus() {
  return api.get('/scan/status').then(r => r.data);
}

// ─── Scrape ─────────────────────────────────────────────
export function getScrapeStatus() {
  return api.get('/scrape/status').then(r => r.data);
}

export function scrapeVideo(videoId) {
  return api.post(`/scrape/${videoId}`).then(r => r.data);
}

export function scrapeBatch() {
  return api.post('/scrape/batch').then(r => r.data);
}

// ─── Search ─────────────────────────────────────────────
export function searchVideos(query, page = 1, limit = 50) {
  return api.get('/search', { params: { q: query, page, limit } }).then(r => r.data);
}

// ─── Settings ───────────────────────────────────────────
export function getSettings() {
  return api.get('/settings').then(r => r.data);
}

export function updateSetting(key, value) {
  return api.put(`/settings/${key}`, { value }).then(r => r.data);
}

// ─── Playlist ──────────────────────────────────────────
export function getPlaylist() {
  return api.get('/playlist').then(r => r.data);
}

export function addToPlaylist(videoId) {
  return api.post(`/playlist/add/${videoId}`).then(r => r.data);
}

export function removeFromPlaylist(videoId) {
  return api.delete(`/playlist/remove/${videoId}`).then(r => r.data);
}

export function clearPlaylist() {
  return api.delete('/playlist/clear').then(r => r.data);
}

// ─── Health ─────────────────────────────────────────────
export function getHealth() {
  return api.get('/health').then(r => r.data);
}

// ─── Browse ─────────────────────────────────────────────
export function browse(params = {}) {
  return api.get('/browse', { params }).then(r => r.data);
}

// ─── Chapters ──────────────────────────────────────────
export function getChapters(videoId) {
  return api.get(`/chapters/${videoId}`).then(r => r.data);
}

// ─── Metadata Scanner ───────────────────────────────────
export function prioritizeMetadata(ids) {
  return api.post('/metadata/prioritize', { ids }).then(r => r.data);
}

export function getMetadataStatus() {
  return api.get('/metadata/status').then(r => r.data);
}

// ─── Favorites ──────────────────────────────────────────
export function getFavorites(params = {}) {
  return api.get('/favorites', { params }).then(r => r.data);
}

export function toggleFavorite(videoId) {
  return api.post(`/favorites/${videoId}`).then(r => r.data);
}

export function getFavoriteStatus(videoId) {
  return api.get(`/favorites/${videoId}/status`).then(r => r.data);
}

export default api;
