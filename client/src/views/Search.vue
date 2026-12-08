<template>
  <div class="search-page">
    <header class="search-header">
      <h1>搜索</h1>
      <div class="search-bar-wrap">
        <div class="search-bar glass">
          <span class="search-bar-icon">🔍</span>
          <input
            ref="searchInput"
            v-model="query"
            type="text"
            placeholder="输入视频名称搜索..."
            @input="onSearchInput"
            @keyup.enter="doSearch"
          />
          <button class="search-btn" @click="doSearch">搜索</button>
        </div>
      </div>
    </header>

    <div v-if="searched && results.length === 0 && !searching" class="no-results">
      <span class="no-results-icon">🔍</span>
      <p>未找到匹配"{{ lastQuery }}"的视频</p>
    </div>

    <!-- Sort bar -->
    <div v-if="results.length > 0" class="sort-bar">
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
      <span class="sort-count">{{ pagination.total }} 条结果</span>
    </div>

    <VideoGrid
      v-if="results.length > 0"
      :videos="sortedResults"
      :title="lastQuery ? `搜索: ${lastQuery}` : ''"
      :loading="searching"
      empty-text="输入关键词搜索视频"
    />

    <div v-if="pagination.totalPages > 1" class="pagination">
      <button :disabled="pagination.page <= 1" @click="changePage(pagination.page - 1)">上一页</button>
      <span class="page-info">{{ pagination.page }} / {{ pagination.totalPages }}</span>
      <button :disabled="pagination.page >= pagination.totalPages" @click="changePage(pagination.page + 1)">下一页</button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { searchVideos } from '@/api';
import VideoGrid from '@/components/VideoGrid.vue';

const route = useRoute();
const router = useRouter();
const query = ref('');
const lastQuery = ref('');
const results = ref([]);
const sortedResults = ref([]);
const searching = ref(false);
const searched = ref(false);
const pagination = ref({ page: 1, totalPages: 1 });
const sortBy = ref('file_name');
const sortOrder = ref('asc');
const pageSize = ref(50);

function onPageSizeChange() {
  pagination.value.page = 1;
  doSearch();
}

function applySort() {
  const order = sortOrder.value === 'asc' ? 1 : -1;
  sortedResults.value = [...results.value].sort((a, b) => {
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
const searchInput = ref(null);

let debounceTimer = null;

function onSearchInput() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (query.value.trim()) doSearch();
  }, 300);
}

async function doSearch() {
  const q = query.value.trim();
  if (!q) return;

  lastQuery.value = q;
  searching.value = true;
  searched.value = true;

  try {
    const data = await searchVideos(q, pagination.value.page, pageSize.value);
    results.value = data.videos;
    sortedResults.value = [...results.value];
    applySort();
    pagination.value = data.pagination;
    // Update URL without reload
    router.replace({ query: { q } });
  } catch (err) {
    console.error('Search failed:', err);
  } finally {
    searching.value = false;
  }
}

function changePage(page) {
  pagination.value.page = page;
  doSearch();
}

onMounted(() => {
  if (route.query.q) {
    query.value = route.query.q;
    doSearch();
  }
  nextTick(() => searchInput.value?.focus());
});
</script>

<style scoped>
.search-page {
  padding: 24px;
  min-height: 100vh;
}
.search-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 0 30px;
}
.search-header h1 {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 24px;
}
.search-bar-wrap {
  width: 100%;
  max-width: 560px;
}
.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 16px;
  border-radius: 14px;
  transition: box-shadow 0.2s;
}
.search-bar:focus-within {
  box-shadow: 0 0 0 2px var(--accent);
}
.search-bar-icon {
  font-size: 18px;
  color: var(--text-secondary);
  flex-shrink: 0;
}
.search-bar input {
  flex: 1;
  padding: 10px 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
}
.search-bar input::placeholder { color: var(--text-secondary); }
.search-btn {
  padding: 8px 20px;
  border: none;
  background: var(--accent);
  color: #fff;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  transition: background 0.2s;
}
.search-btn:hover { background: var(--accent-hover); }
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
.page-size-group { display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 10px; }
.no-results {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  gap: 12px;
  color: var(--text-secondary);
}
.no-results-icon { font-size: 40px; }
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 32px 24px;
}
.pagination button {
  padding: 8px 20px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  border-radius: 6px;
  cursor: pointer;
}
.pagination button:disabled { opacity: 0.4; cursor: not-allowed; }
.pagination button:hover:not(:disabled) { border-color: var(--accent); }
.page-info { color: var(--text-secondary); font-size: 14px; }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .search-page { padding: 16px; }
  .search-header { padding: 30px 0 20px; }
  .search-header h1 { font-size: 24px; margin-bottom: 16px; }
  .sort-bar { flex-wrap: wrap; gap: 8px; }
  .sort-count { width: 100%; }
}
@media (max-width: 480px) {
  .search-header { padding: 20px 0 16px; }
  .search-header h1 { font-size: 22px; margin-bottom: 12px; }
  .search-bar { padding: 2px 2px 2px 12px; }
  .search-bar input { font-size: 15px; padding: 8px 0; }
  .search-btn { padding: 6px 14px; font-size: 13px; }
  .pagination { gap: 8px; padding: 20px 12px; }
  .pagination button { padding: 6px 14px; font-size: 13px; }
}
</style>
