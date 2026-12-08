<template>
  <div class="folder-card glass" @click="handleClick" :style="{ '--folder-color': folderColor }">
    <div class="card-poster">
      <div class="folder-art">
        <div class="folder-icon">{{ folder.isSource ? (folder.icon || '💻') : '📁' }}</div>
        <div class="folder-preview">
          <span v-for="i in 4" :key="i" class="preview-bar" :style="{ width: (40 + Math.random() * 40) + '%' }"></span>
        </div>
      </div>
      <div class="card-overlay">
        <span class="open-icon">📂</span>
      </div>
      <div class="card-badges">
        <span class="badge count">{{ folder.count }} 个视频</span>
        <span v-if="folder.hasSubFolders" class="badge sub">📂 子目录</span>
      </div>
    </div>
    <div class="card-info">
      <h3 class="card-title" :title="folder.name">{{ folder.name }}</h3>
      <div class="card-meta">
        <span v-if="folder.isSource" class="source-type">
          {{ folder.type === 'smb' ? 'SMB 挂载' : '本地目录' }}
        </span>
        <span v-else class="sub-folder-indicator">文件夹</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  folder: { type: Object, required: true },
  sourceId: { type: [Number, String], default: null },
});

const emit = defineEmits(['navigate']);

const folderColor = computed(() => {
  const colors = ['#e65100', '#2e7d32', '#01579b', '#4a148c', '#00695c', '#37474f', '#827717', '#bf360c'];
  const id = props.folder.id || props.folder.name?.length || 0;
  return colors[id % colors.length];
});

function handleClick() {
  emit('navigate', props.folder);
}
</script>

<style scoped>
.folder-card {
  display: block;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1),
              box-shadow 0.25s ease;
  text-decoration: none;
  color: inherit;
  transform: translateZ(0);
}
.folder-card:hover {
  transform: translateY(-6px) scale(1.02);
  box-shadow: var(--shadow-card);
}
.folder-card:hover .card-overlay { opacity: 1; }
.card-poster {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--folder-color, var(--bg-card-solid));
  overflow: hidden;
}
.folder-art {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px;
  background: linear-gradient(135deg, rgba(0,0,0,0.25), rgba(0,0,0,0.05));
}
.folder-icon {
  font-size: 40px;
  line-height: 1;
  filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.2));
}
.folder-preview {
  width: 70%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  opacity: 0.35;
}
.preview-bar {
  height: 3px;
  background: rgba(255,255,255,0.5);
  border-radius: 2px;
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
.open-icon { font-size: 32px; }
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
.badge.count {
  background: rgba(0,0,0,0.55);
  color: #fff;
}
.badge.sub {
  background: rgba(255,145,0,0.8);
  color: #fff;
}
.card-info {
  padding: 10px 12px 12px;
}
.card-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--text-primary);
}
.card-meta {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
