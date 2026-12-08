<template>
  <div class="settings-page">
    <header class="page-header">
      <h1>设置</h1>
    </header>

    <div class="settings-content">
      <!-- Scan Sources -->
      <section class="settings-section">
        <div class="section-header">
          <h2>扫描目录</h2>
          <router-link to="/settings/sources" class="btn-manage">管理</router-link>
        </div>
        <div v-if="sources.length === 0" class="section-empty">
          暂无扫描目录，<router-link to="/settings/sources">添加一个</router-link>
        </div>
        <div v-else class="source-list">
          <div v-for="source in sources" :key="source.id" class="source-item">
            <div class="source-icon">{{ source.type === 'smb' ? '🌐' : '💻' }}</div>
            <div class="source-info">
              <div class="source-name">{{ source.name }}</div>
              <div class="source-path">{{ source.path }}</div>
            </div>
            <div class="source-status">
              <span :class="['status-dot', source.status]"></span>
              <span>{{ source.status === 'idle' ? '正常' : source.status === 'scanning' ? '扫描中' : '错误' }}</span>
            </div>
            <span v-if="source.video_count" class="source-count">{{ source.video_count }} 个视频</span>
          </div>
        </div>
      </section>

      <!-- Scan -->
      <section class="settings-section">
        <h2>扫描媒体库</h2>
        <div class="setting-item">
          <div class="setting-row">
            <button class="btn-scan" @click="handleScan" :disabled="scanning">
              {{ scanning ? '🔄 扫描中...' : '🔄 开始扫描' }}
            </button>
            <div class="scan-source-list">
              <span v-for="s in sources" :key="s.id" :class="['source-pill', s.status]">
                {{ s.name }}
              </span>
            </div>
          </div>
          <!-- Progress -->
          <div v-if="scanning" class="scan-progress-wrap">
            <div class="scan-progress-bar">
              <div class="scan-progress-fill" :style="{ width: scanProgress + '%' }"></div>
            </div>
            <span class="scan-progress-text">{{ scanStatus }}</span>
          </div>
        </div>
      </section>

      <!-- Behavior -->
      <section class="settings-section">
        <h2>浏览设置</h2>
        <div class="toggle-list">
          <label class="toggle-row">
            <span class="toggle-info">
              <span class="toggle-label-text">全局新标签页打开</span>
              <span class="toggle-desc">所有视频和文件夹链接均在新标签页打开</span>
            </span>
            <input type="checkbox" v-model="openInNewTab" @change="onTabChange" />
            <span class="toggle-track">
              <span class="toggle-thumb"></span>
            </span>
          </label>
          <label class="toggle-row">
            <span class="toggle-info">
              <span class="toggle-label-text">仅播放页面在新标签页打开</span>
              <span class="toggle-desc">仅视频播放页（/play/xxx）在新标签页打开，其他保持当前页</span>
            </span>
            <input type="checkbox" v-model="playInNewTab" @change="onPlayTabChange" />
            <span class="toggle-track">
              <span class="toggle-thumb"></span>
            </span>
          </label>
        </div>
      </section>

      <!-- Theme -->
      <section class="settings-section">
        <h2>主题设置</h2>
        <div class="setting-item">
          <label>外观模式</label>
          <div class="theme-options">
            <button v-for="opt in themeOptions" :key="opt.value"
              :class="['theme-option', { active: theme === opt.value }]"
              @click="setTheme(opt.value)">
              <span class="theme-option-icon">{{ opt.icon }}</span>
              <span class="theme-option-label">{{ opt.label }}</span>
              <span class="theme-option-desc">{{ opt.desc }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- TMDB Configuration -->
      <section class="settings-section">
        <h2>TMDB 刮削配置</h2>
        <div class="setting-item">
          <label>API Key</label>
          <div class="setting-row">
            <input
              v-model="tmdbKey"
              type="password"
              placeholder="输入 TMDB API Key"
              class="setting-input"
            />
            <button class="btn-save" @click="saveTmdbKey">保存</button>
          </div>
          <p class="setting-hint">
            前往 <a href="https://www.themoviedb.org/settings/api" target="_blank" class="external-link">TMDB API</a>
            免费注册获取 API Key
          </p>
        </div>
        <div class="setting-item">
          <label>刮削状态</label>
          <div class="setting-row">
            <span :class="['status-badge', scraperConfigured ? 'ok' : 'warn']">
              {{ scraperConfigured ? '✅ 已配置' : '⚠️ 未配置' }}
            </span>
            <button class="btn-scrape-all" @click="batchScrape" :disabled="batchScraping">
              {{ batchScraping ? '刮削中...' : '📥 批量刮削未处理视频' }}
            </button>
          </div>
        </div>
      </section>

      <!-- Server Info -->
      <section class="settings-section">
        <h2>服务器信息</h2>
        <div class="setting-item">
          <label>服务状态</label>
          <div class="setting-row">
            <span :class="['status-badge', health ? 'ok' : 'warn']">
              {{ health ? '✅ 运行中' : '❌ 离线' }}
            </span>
          </div>
        </div>
        <div class="setting-item" v-if="health">
          <label>TMDB</label>
          <span>{{ health.tmdb }}</span>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, inject } from 'vue';
import { getSources, getSettings, updateSetting, getHealth, scrapeBatch, getScrapeStatus, scanAll, getScanStatus } from '@/api';
import { useTheme } from '@/composables/useTheme';

const showToast = inject('showToast');
const { theme, setTheme } = useTheme();
const themeOptions = [
  { value: 'dark', icon: '🌙', label: '深色模式', desc: '全局深色主题' },
  { value: 'light', icon: '☀️', label: '浅色模式', desc: '全局浅色主题' },
  { value: 'system', icon: '💻', label: '跟随系统', desc: '自动匹配系统设置' },
];
const sources = ref([]);
const tmdbKey = ref('');
const scraperConfigured = ref(false);
const batchScraping = ref(false);
const health = ref(null);
const scanning = ref(false);
const scanProgress = ref(0);
const scanStatus = ref('');
let scanProgressTimer = null;
const openInNewTab = ref(localStorage.getItem('openInNewTab') === 'true');
const playInNewTab = ref(localStorage.getItem('playInNewTab') === 'true');

function onTabChange() {
  localStorage.setItem('openInNewTab', openInNewTab.value);
  if (openInNewTab.value) playInNewTab.value = false;
  localStorage.setItem('playInNewTab', playInNewTab.value);
}

function onPlayTabChange() {
  localStorage.setItem('playInNewTab', playInNewTab.value);
  if (playInNewTab.value) openInNewTab.value = false;
  localStorage.setItem('openInNewTab', openInNewTab.value);
}

async function handleScan() {
  scanning.value = true;
  scanProgress.value = 0;
  scanStatus.value = '正在扫描...';

  scanProgressTimer = setInterval(async () => {
    try {
      const status = await getScanStatus();
      const active = status.sources.filter(s => s.status === 'scanning');
      if (active.length > 0) {
        scanStatus.value = `正在扫描 ${active.length} 个目录...`;
        scanProgress.value = Math.min(90, scanProgress.value + 8);
      } else {
        scanProgress.value = 100;
        scanStatus.value = '扫描完成';
      }
    } catch {}
  }, 2000);

  try {
    const result = await scanAll();
    scanProgress.value = 100;
    scanStatus.value = `完成！${result.totalFiles} 个视频`;
    showToast(`扫描完成！共 ${result.totalFiles} 个视频`, 'success');
  } catch (err) {
    scanStatus.value = '扫描失败';
    showToast(err.message, 'error');
  } finally {
    setTimeout(() => {
      scanning.value = false;
      scanProgress.value = 0;
      if (scanProgressTimer) { clearInterval(scanProgressTimer); scanProgressTimer = null; }
    }, 3000);
  }
}

async function loadSettings() {
  try {
    const [sourcesData, settingsData, healthData, scrapeStatus] = await Promise.all([
      getSources(),
      getSettings(),
      getHealth(),
      getScrapeStatus(),
    ]);
    sources.value = sourcesData.sources;
    tmdbKey.value = settingsData.settings.tmdb_api_key || '';
    health.value = healthData;
    scraperConfigured.value = scrapeStatus.configured;
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
}

async function saveTmdbKey() {
  try {
    await updateSetting('tmdb_api_key', tmdbKey.value);
    showToast('TMDB API Key 已保存', 'success');
    scraperConfigured.value = !!tmdbKey.value;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function batchScrape() {
  batchScraping.value = true;
  try {
    const result = await scrapeBatch();
    showToast(`批量刮削完成：成功 ${result.scraped}，失败 ${result.failed}`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    batchScraping.value = false;
  }
}

onMounted(loadSettings);

onUnmounted(() => {
  if (scanProgressTimer) clearInterval(scanProgressTimer);
});
</script>

<style scoped>
.settings-page {
  padding: 24px;
  max-width: 800px;
  min-height: 100vh;
}
.page-header h1 {
  font-size: 26px;
  font-weight: 700;
  margin-bottom: 24px;
}
.settings-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.settings-section {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 20px;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.settings-section h2 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 16px;
}
.section-header h2 { margin-bottom: 0; }
.btn-manage {
  font-size: 13px;
  color: var(--accent);
  text-decoration: none;
  padding: 4px 12px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  transition: all 0.2s;
}
.btn-manage:hover { background: var(--accent); color: #fff; }
.section-empty {
  color: var(--text-secondary);
  font-size: 14px;
}
.section-empty a { color: var(--accent); }
.source-list { display: flex; flex-direction: column; gap: 8px; }
.source-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 8px;
}
.source-icon { font-size: 20px; }
.source-info { flex: 1; min-width: 0; }
.source-name { font-size: 14px; font-weight: 500; }
.source-path { font-size: 12px; color: var(--text-secondary); word-break: break-all; }
.source-status { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-secondary); }
.status-dot {
  width: 8px; height: 8px; border-radius: 50%;
}
.status-dot.idle { background: var(--success); }
.status-dot.scanning { background: var(--warning); animation: pulse 1s infinite; }
.status-dot.error { background: #e53935; }
.status-dot.disconnected { background: #888; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
.source-count { font-size: 12px; color: var(--text-secondary); }
.setting-item {
  margin-bottom: 16px;
}
.setting-item label {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  margin-bottom: 8px;
  font-weight: 500;
}
.setting-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.setting-input {
  flex: 1;
  max-width: 400px;
  padding: 10px 12px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
}
.setting-input:focus { border-color: var(--accent); }
.setting-hint {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 6px;
}
.external-link { color: var(--accent); }
.btn-scan {
  padding: 12px 28px;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-scan:hover:not(:disabled) { background: var(--accent-hover); }
.btn-scan:disabled { opacity: 0.5; cursor: not-allowed; }
.scan-source-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-left: 12px;
}
.source-pill {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 12px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
}
.source-pill.scanning { border-color: var(--accent); color: var(--accent); }
.source-pill.idle { border-color: var(--success); color: var(--success); }
.scan-progress-wrap {
  margin-top: 12px;
}
.scan-progress-bar {
  height: 6px;
  background: var(--bg-secondary);
  border-radius: 3px;
  overflow: hidden;
}
.scan-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent), var(--accent-hover));
  border-radius: 3px;
  transition: width 0.5s ease;
}
.scan-progress-text {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 6px;
  display: block;
}
.theme-options {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.theme-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 20px;
  border: 2px solid var(--border-color);
  background: var(--bg-secondary);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  min-width: 120px;
  flex: 1;
}
.theme-option:hover { border-color: var(--accent); }
.theme-option.active { border-color: var(--accent); background: var(--accent-glass); }
.theme-option-icon { font-size: 28px; }
.theme-option-label { font-size: 14px; font-weight: 500; color: var(--text-primary); }
.theme-option-desc { font-size: 11px; color: var(--text-secondary); }
.btn-save, .btn-scrape-all {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-save { background: var(--accent); color: #fff; }
.btn-save:hover { background: var(--accent-hover); }
.btn-scrape-all { background: transparent; border: 1px solid var(--border-color); color: var(--text-primary); }
.btn-scrape-all:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.btn-scrape-all:disabled { opacity: 0.5; cursor: not-allowed; }
.status-badge {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
}
.toggle-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  cursor: pointer;
  user-select: none;
  padding: 12px 14px;
  background: var(--bg-secondary);
  border-radius: 10px;
  transition: background 0.2s;
}
.toggle-row:hover {
  background: var(--bg-hover);
}
.toggle-row input { display: none; }
.toggle-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}
.toggle-label-text { font-size: 14px; color: var(--text-primary); font-weight: 500; }
.toggle-desc { font-size: 12px; color: var(--text-secondary); }
.toggle-track {
  width: 44px;
  height: 24px;
  background: var(--border-color);
  border-radius: 12px;
  position: relative;
  transition: background 0.2s;
  flex-shrink: 0;
}
.toggle-row input:checked + .toggle-track {
  background: var(--accent);
}
.toggle-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.toggle-row input:checked + .toggle-track .toggle-thumb {
  transform: translateX(20px);
}
.status-badge.ok { background: rgba(0,200,83,0.15); color: var(--success); }
.status-badge.warn { background: rgba(255,145,0,0.15); color: var(--warning); }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .settings-page { padding: 16px; }
  .page-header h1 { font-size: 22px; margin-bottom: 16px; }
  .settings-section { padding: 16px; }
  .source-item { flex-wrap: wrap; gap: 8px; }
  .source-status { width: auto; }
  .source-count { width: auto; margin-left: auto; }
  .setting-row { flex-wrap: wrap; }
  .setting-input { max-width: 100%; }
  .theme-option { padding: 12px 16px; min-width: 100px; }
  .toggle-row { padding: 10px 12px; gap: 12px; }
}
@media (max-width: 480px) {
  .settings-page { padding: 12px; }
  .settings-section { padding: 12px; }
  .settings-section h2 { font-size: 16px; }
  .theme-options { gap: 8px; }
  .theme-option { padding: 10px 12px; min-width: 80px; }
  .theme-option-icon { font-size: 22px; }
  .theme-option-label { font-size: 12px; }
  .theme-option-desc { display: none; }
  .btn-scan { width: 100%; text-align: center; }
  .scan-source-list { margin-left: 0; width: 100%; margin-top: 8px; }
  .toggle-label-text { font-size: 13px; }
  .toggle-desc { font-size: 11px; }
}
</style>
