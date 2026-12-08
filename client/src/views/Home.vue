<template>
  <div class="home-page">
    <header class="page-header">
      <div class="header-top">
        <h1>媒体库</h1>
        <div class="header-actions">
          <div class="sort-group glass">
            <label class="sort-label">排序</label>
            <select v-model="sortBy" class="sort-select" @change="onSortChange">
              <option value="created_at">入库时间</option>
              <option value="file_created_at">文件创建时间</option>
              <option value="file_name">名称</option>
              <option value="file_size">大小</option>
            </select>
            <button class="sort-order-btn" @click="toggleOrder" :title="sortOrder === 'desc' ? '倒序' : '正序'">
              {{ sortOrder === 'desc' ? '↓' : '↑' }}
            </button>
          </div>
          <div class="page-size-group glass">
            <label class="sort-label">每页</label>
            <select v-model.number="pageSize" class="sort-select" @change="onPageSizeChange">
              <option :value="30">30</option>
              <option :value="40">40</option>
              <option :value="50">50</option>
              <option :value="60">60</option>
              <option :value="70">70</option>
              <option :value="80">80</option>
              <option :value="90">90</option>
              <option :value="100">100</option>
            </select>
          </div>
          <div class="search-box glass">
            <input v-model="searchQuery" type="text" placeholder="搜索视频..." @keyup.enter="doSearch" />
            <button class="search-btn" @click="doSearch">🔍</button>
          </div>
        </div>
      </div>
      <div class="tabs-row">
        <button v-for="tab in mediaTabs" :key="tab.key"
          :class="['tab-item', { active: activeTab === tab.key }]"
          @click="switchTab(tab.key)">
          {{ tab.label }}
        </button>
      </div>
    </header>

    <VideoGrid :videos="videos" :loading="loading" :empty-text="emptyText" />

    <!-- Pagination with page jump -->
    <div v-if="pagination.totalPages > 1" class="pagination glass">
      <button :disabled="pagination.page <= 1" @click="changePage(pagination.page - 1)">‹</button>
      <button
        v-for="p in visiblePages" :key="p"
        :class="['page-btn', { active: p === pagination.page }]"
        @click="changePage(p)"
      >{{ p }}</button>
      <span class="page-ellipsis" v-if="pagination.totalPages > 7">...</span>
      <div class="page-jump">
        <input v-model="jumpPage" type="number" :min="1" :max="pagination.totalPages"
          @keyup.enter="jumpToPage" @blur="jumpToPage" placeholder="页" />
      </div>
      <button :disabled="pagination.page >= pagination.totalPages" @click="changePage(pagination.page + 1)">›</button>
      <span class="page-total">{{ pagination.total }} 条</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getVideos } from '@/api';
import VideoGrid from '@/components/VideoGrid.vue';

const router = useRouter();
const videos = ref([]);
const loading = ref(true);
const activeTab = ref('all');
const searchQuery = ref('');
const sortBy = ref('created_at');
const sortOrder = ref('desc');
const pageSize = ref(50);
const pagination = ref({ page: 1, totalPages: 1, total: 0 });
const jumpPage = ref('');

const mediaTabs = [
  { key: 'all', label: '全部' },
  { key: 'movie', label: '电影' },
  { key: 'tv', label: '剧集' },
  { key: 'unscraped', label: '未刮削' },
];

const emptyText = ref('暂无视频，请先在设置中添加扫描目录');

const visiblePages = computed(() => {
  const { page, totalPages } = pagination.value;
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [];
  // Always show first 2
  pages.push(1, 2);
  let start = Math.max(3, page - 1);
  let end = Math.min(totalPages - 1, page + 1);
  if (page <= 3) { start = 3; end = 5; }
  if (page >= totalPages - 2) { start = totalPages - 3; end = totalPages - 1; }
  for (let i = start; i <= end; i++) pages.push(i);
  pages.push(totalPages);
  return [...new Set(pages)];
});

async function loadVideos() {
  loading.value = true;
  try {
    const params = { page: pagination.value.page, limit: pageSize.value, sort: sortBy.value, order: sortOrder.value };
    if (activeTab.value !== 'all') params.type = activeTab.value;
    const data = await getVideos(params);
    videos.value = data.videos;
    pagination.value = data.pagination;
    jumpPage.value = '';
  } catch (err) {
    console.error('Failed to load videos:', err);
  } finally {
    loading.value = false;
  }
}

function switchTab(tab) { activeTab.value = tab; pagination.value.page = 1; loadVideos(); }
function onSortChange() { pagination.value.page = 1; loadVideos(); }
function toggleOrder() { sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc'; pagination.value.page = 1; loadVideos(); }
function onPageSizeChange() { pagination.value.page = 1; loadVideos(); }
function changePage(page) { pagination.value.page = page; loadVideos(); }
function jumpToPage() {
  const p = parseInt(jumpPage.value);
  if (p && p >= 1 && p <= pagination.value.totalPages) {
    pagination.value.page = p;
    loadVideos();
  }
  jumpPage.value = '';
}
function doSearch() {
  if (searchQuery.value.trim()) router.push({ path: '/search', query: { q: searchQuery.value.trim() } });
}

onMounted(loadVideos);
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  background: var(--bg-primary);
}
.page-header {
  padding: 24px 24px 0;
}
.header-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}
.header-top h1 { font-size: 26px; font-weight: 700; }
.header-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.sort-group {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 10px;
}
.sort-label { font-size: 12px; color: var(--text-secondary); }
.sort-select {
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  cursor: pointer;
  padding: 4px;
}
.sort-select option { background: var(--bg-card-solid); color: var(--text-primary); }
.sort-order-btn {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 16px;
  padding: 2px 4px;
  transition: color 0.2s;
}
.sort-order-btn:hover { color: var(--accent); }
.search-box {
  display: flex;
  align-items: center;
  border-radius: 10px;
  overflow: hidden;
}
.search-box input {
  padding: 8px 12px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  outline: none;
  width: 180px;
  font-size: 14px;
}
.search-box input::placeholder { color: var(--text-secondary); }
.search-btn { padding: 8px 12px; border: none; background: transparent; cursor: pointer; font-size: 16px; }
.tabs-row { display: flex; gap: 6px; flex-wrap: wrap; padding-bottom: 4px; }
.tab-item {
  padding: 5px 14px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
  transition: all 0.2s;
}
.tab-item:hover { border-color: var(--accent); color: var(--accent); }
.tab-item.active { background: var(--accent); border-color: var(--accent); color: #fff; }

/* Pagination */
.pagination {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  margin: 32px auto;
  border-radius: 12px;
  width: auto;
  justify-content: center;
  display: flex;
}
.pagination button {
  min-width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
  padding: 0 8px;
}
.pagination button:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.pagination button:disabled { opacity: 0.3; cursor: not-allowed; }
.page-btn.active {
  background: var(--accent) !important;
  color: #fff !important;
  font-weight: 600;
}
.page-ellipsis { color: var(--text-secondary); padding: 0 4px; font-size: 12px; }
.page-jump input {
  width: 48px;
  height: 32px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: transparent;
  color: var(--text-primary);
  text-align: center;
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s;
}
.page-jump input:focus { border-color: var(--accent); }
.page-jump input::placeholder { color: var(--text-secondary); font-size: 11px; }
/* Hide spinner for number input */
.page-size-group { display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 10px; }
.page-jump input::-webkit-outer-spin-button,
.page-jump input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.page-total { color: var(--text-secondary); font-size: 12px; margin-left: 8px; }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .page-header { padding: 16px 16px 0; }
  .header-top h1 { font-size: 22px; }
  .header-top { flex-direction: column; align-items: flex-start; gap: 12px; }
  .header-actions { width: 100%; gap: 8px; }
  .search-box { flex: 1; min-width: 0; }
  .search-box input { width: 100%; }
}
@media (max-width: 480px) {
  .tabs-row { flex-wrap: nowrap; overflow-x: auto; gap: 4px; padding-bottom: 8px; -webkit-overflow-scrolling: touch; }
  .tabs-row::-webkit-scrollbar { height: 0; }
  .tab-item { flex-shrink: 0; padding: 5px 12px; font-size: 12px; }
  .pagination { gap: 2px; padding: 6px 8px; flex-wrap: wrap; }
  .pagination button { min-width: 28px; height: 28px; font-size: 12px; padding: 0 4px; }
  .page-ellipsis { display: none; }
  .page-jump input { width: 36px; height: 28px; font-size: 12px; }
  .page-total { font-size: 11px; margin-left: 4px; }
  .sort-group, .page-size-group { padding: 2px 8px; }
  .sort-select { font-size: 12px; }
  .sort-label { font-size: 11px; }
}
@media (max-width: 400px) {
  .page-header { padding: 12px 12px 0; }
}
</style>
