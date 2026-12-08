<template>
  <div class="sources-page">
    <header class="page-header">
      <button class="btn-back" @click="$router.push('/settings')">← 返回</button>
      <h1>扫描源管理</h1>
      <button class="btn-add" @click="showAddForm = true">+ 添加目录</button>
    </header>

    <!-- Add form -->
    <div v-if="showAddForm" class="source-form-overlay" @click.self="showAddForm = false">
      <div class="source-form">
        <h2>添加扫描目录</h2>
        <div class="form-group">
          <label>名称</label>
          <input v-model="form.name" placeholder="例如：电影库" class="form-input" />
        </div>
        <div class="form-group">
          <label>类型</label>
          <div class="form-tabs">
            <button :class="['tab', { active: form.type === 'local' }]" @click="form.type = 'local'">本地目录</button>
            <button :class="['tab', { active: form.type === 'smb' }]" @click="form.type = 'smb'">SMB 挂载</button>
          </div>
        </div>
        <div v-if="form.type === 'local'" class="form-group">
          <label>目录路径</label>
          <input v-model="form.path" placeholder="例如：D:/Videos/Movies" class="form-input" />
        </div>
        <template v-else>
          <div class="form-group">
            <label>SMB 主机地址</label>
            <input v-model="form.smb_host" placeholder="例如：192.168.1.100" class="form-input" />
          </div>
          <div class="form-group">
            <label>共享名</label>
            <input v-model="form.smb_share" placeholder="例如：video" class="form-input" />
          </div>
          <div class="form-group">
            <label>用户名（可选）</label>
            <input v-model="form.smb_username" placeholder="guest" class="form-input" />
          </div>
          <div class="form-group">
            <label>密码（可选）</label>
            <input v-model="form.smb_password" type="password" class="form-input" />
          </div>
        </template>
        <div class="form-actions">
          <button class="btn-cancel" @click="showAddForm = false">取消</button>
          <button class="btn-submit" @click="handleAddSource" :disabled="submitting">
            {{ submitting ? '添加中...' : '添加' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Source list -->
    <div v-if="sources.length === 0 && !loading" class="empty-state">
      <span class="empty-icon">📁</span>
      <p>还没有扫描目录</p>
      <button class="btn-add-empty" @click="showAddForm = true">添加第一个目录</button>
    </div>

    <div v-else class="source-cards">
      <div v-for="source in sources" :key="source.id" class="source-card">
        <div class="card-header">
          <div class="card-title-row">
            <span class="card-icon">{{ source.type === 'smb' ? '🌐' : '💻' }}</span>
            <h3>{{ source.name }}</h3>
            <span :class="['source-badge', source.type]">{{ source.type === 'smb' ? 'SMB' : '本地' }}</span>
          </div>
          <div class="card-actions">
            <button class="btn-action scan" @click="doScan(source.id)" :disabled="source.status === 'scanning'">
              {{ source.status === 'scanning' ? '扫描中' : '🔄 扫描' }}
            </button>
            <button class="btn-action delete" @click="doDelete(source.id)">🗑️ 删除</button>
          </div>
        </div>
        <div class="card-body">
          <div class="card-info">
            <span class="info-label">路径</span>
            <span class="info-value">{{ source.path }}</span>
          </div>
          <div class="card-info">
            <span class="info-label">状态</span>
            <span :class="['status-tag', source.status]">
              {{ source.status === 'idle' ? '正常' : source.status === 'scanning' ? '扫描中' : '错误' }}
            </span>
          </div>
          <div v-if="source.last_scan_at" class="card-info">
            <span class="info-label">上次扫描</span>
            <span class="info-value">{{ formatDate(source.last_scan_at) }}</span>
          </div>
          <div v-if="source.video_count !== undefined" class="card-info">
            <span class="info-label">视频数</span>
            <span class="info-value">{{ source.video_count }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, inject } from 'vue';
import { getSources, addSource as apiAddSource, deleteSource, scanSource } from '@/api';

const showToast = inject('showToast');
const sources = ref([]);
const loading = ref(true);
const showAddForm = ref(false);
const submitting = ref(false);
const form = ref({
  name: '', type: 'local', path: '',
  smb_host: '', smb_share: '', smb_username: '', smb_password: '',
});

async function loadSources() {
  try {
    const data = await getSources();
    sources.value = data.sources;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    loading.value = false;
  }
}

async function handleAddSource() {
  if (!form.value.name) return showToast('请输入名称', 'warning');
  if (form.value.type === 'local' && !form.value.path) return showToast('请输入目录路径', 'warning');
  if (form.value.type === 'smb' && (!form.value.smb_host || !form.value.smb_share)) {
    return showToast('请输入 SMB 主机和共享名', 'warning');
  }

  submitting.value = true;
  try {
    await apiAddSource(form.value);
    showToast('扫描目录已添加', 'success');
    showAddForm.value = false;
    form.value = { name: '', type: 'local', path: '', smb_host: '', smb_share: '', smb_username: '', smb_password: '' };
    await loadSources();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    submitting.value = false;
  }
}

async function doScan(id) {
  try {
    await scanSource(id);
    showToast('开始扫描', 'info');
    await loadSources();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function doDelete(id) {
  if (!confirm('确定删除此扫描目录？关联的视频数据也会被删除。')) return;
  try {
    await deleteSource(id);
    showToast('已删除', 'success');
    await loadSources();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleString('zh-CN');
}

onMounted(loadSources);
</script>

<style scoped>
.sources-page {
  padding: 24px;
  min-height: 100vh;
  max-width: 800px;
}
.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}
.page-header h1 { font-size: 26px; font-weight: 700; flex: 1; }
.btn-back {
  padding: 8px 16px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-secondary);
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}
.btn-add, .btn-add-empty {
  padding: 8px 20px;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}
.btn-add:hover, .btn-add-empty:hover { background: var(--accent-hover); }

/* Form overlay */
.source-form-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.source-form {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 24px;
  width: 90%;
  max-width: 480px;
}
.source-form h2 { font-size: 20px; margin-bottom: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label {
  display: block;
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
  font-weight: 500;
}
.form-input {
  width: 100%;
  padding: 10px 12px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
}
.form-input:focus { border-color: var(--accent); }
.form-tabs { display: flex; gap: 4px; background: var(--bg-secondary); border-radius: 6px; padding: 3px; }
.form-tabs .tab {
  flex: 1;
  padding: 8px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}
.form-tabs .tab.active { background: var(--accent); color: #fff; }
.form-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 20px; }
.btn-cancel, .btn-submit {
  padding: 10px 24px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}
.btn-cancel { background: transparent; border: 1px solid var(--border-color); color: var(--text-secondary); }
.btn-submit { background: var(--accent); color: #fff; border: none; }
.btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }

/* Cards */
.source-cards { display: flex; flex-direction: column; gap: 16px; }
.source-card {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 16px 20px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.card-icon { font-size: 20px; }
.card-title-row h3 { font-size: 16px; font-weight: 600; }
.source-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}
.source-badge.local { background: rgba(0,161,214,0.15); color: var(--accent); }
.source-badge.smb { background: rgba(255,145,0,0.15); color: var(--warning); }
.card-actions { display: flex; gap: 8px; }
.btn-action {
  padding: 6px 12px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
}
.btn-action.scan:hover { border-color: var(--accent); color: var(--accent); }
.btn-action.scan:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-action.delete:hover { border-color: #e53935; color: #e53935; }
.card-body { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card-info { display: flex; flex-direction: column; gap: 2px; }
.info-label { font-size: 12px; color: var(--text-secondary); }
.info-value { font-size: 14px; word-break: break-all; }
.status-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}
.status-tag.idle { background: rgba(0,200,83,0.15); color: var(--success); }
.status-tag.scanning { background: rgba(255,145,0,0.15); color: var(--warning); }
.status-tag.error { background: rgba(229,57,53,0.15); color: #e53935; }
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 16px;
  color: var(--text-secondary);
}
.empty-icon { font-size: 48px; }
.btn-add-empty { margin-top: 8px; }

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .sources-page { padding: 16px; }
  .page-header { flex-wrap: wrap; gap: 8px; }
  .page-header h1 { font-size: 22px; order: 3; width: 100%; }
  .source-form { padding: 16px; }
  .card-body { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
  .sources-page { padding: 12px; }
  .page-header { margin-bottom: 16px; }
  .card-actions { flex-direction: column; }
  .btn-action { text-align: center; }
}
</style>
