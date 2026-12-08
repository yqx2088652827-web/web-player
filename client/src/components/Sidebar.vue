<template>
  <aside class="sidebar glass-strong" :class="{ collapsed, 'mobile-open': mobileOpen }">
    <!-- Toggle button (desktop only) -->
    <button class="toggle-btn" @click="toggleSidebar" :title="collapsed ? '展开侧边栏' : '收起侧边栏'">
      <span class="toggle-icon">{{ collapsed ? '▶' : '◀' }}</span>
    </button>

    <!-- Close button (mobile only) -->
    <button class="mobile-close-btn" @click="closeMobile">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 6L6 18M6 6l12 12"/>
      </svg>
    </button>

    <div class="sidebar-header">
      <div class="logo">
        <svg viewBox="0 0 32 32" width="28" height="28">
          <rect width="32" height="32" rx="6" fill="var(--accent)"/>
          <polygon points="12,8 12,24 24,16" fill="white"/>
        </svg>
        <span class="logo-text" v-show="!collapsed">小轩影院</span>
      </div>
    </div>

    <nav class="sidebar-nav">
      <router-link to="/" class="nav-item" :class="{ active: $route.path === '/' }" :title="collapsed ? '媒体库' : ''" @click="closeMobile">
        <span class="nav-icon">🏠</span>
        <span class="nav-label" v-show="!collapsed">媒体库</span>
      </router-link>
      <router-link to="/browse" class="nav-item" active-class="active" :title="collapsed ? '文件夹' : ''" @click="closeMobile">
        <span class="nav-icon">📁</span>
        <span class="nav-label" v-show="!collapsed">文件夹</span>
      </router-link>
      <router-link to="/recent" class="nav-item" active-class="active" :title="collapsed ? '最近添加' : ''" @click="closeMobile">
        <span class="nav-icon">🕐</span>
        <span class="nav-label" v-show="!collapsed">最近添加</span>
      </router-link>
      <router-link to="/search" class="nav-item" active-class="active" :title="collapsed ? '搜索' : ''" @click="closeMobile">
        <span class="nav-icon">🔍</span>
        <span class="nav-label" v-show="!collapsed">搜索</span>
      </router-link>
      <router-link to="/playlist" class="nav-item" active-class="active" :title="collapsed ? '播放列表' : ''" @click="closeMobile">
        <span class="nav-icon">📋</span>
        <span class="nav-label" v-show="!collapsed">播放列表</span>
      </router-link>
      <router-link to="/favorites" class="nav-item" active-class="active" :title="collapsed ? '收藏' : ''" @click="closeMobile">
        <span class="nav-icon">⭐</span>
        <span class="nav-label" v-show="!collapsed">收藏</span>
      </router-link>
    </nav>

    <div class="sidebar-divider" v-show="!collapsed"></div>

    <nav class="sidebar-nav">
      <router-link to="/settings" class="nav-item" active-class="active" :title="collapsed ? '设置' : ''" @click="closeMobile">
        <span class="nav-icon">⚙️</span>
        <span class="nav-label" v-show="!collapsed">设置</span>
      </router-link>
    </nav>

    <div class="sidebar-footer-placeholder"></div>
  </aside>
</template>

<script setup>
const props = defineProps({
  collapsed: { type: Boolean, default: false },
  mobileOpen: { type: Boolean, default: false },
});
const emit = defineEmits(['toggle-sidebar', 'close-mobile']);

function toggleSidebar() {
  emit('toggle-sidebar');
}
function closeMobile() {
  emit('close-mobile');
}
</script>

<style scoped>
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--sidebar-width);
  display: flex;
  flex-direction: column;
  z-index: 100;
  border-right: 1px solid var(--border-color);
  transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1),
              transform 0.3s cubic-bezier(0.16, 1, 0.3, 1),
              background 0.3s ease;
  overflow: hidden;
}
.sidebar.collapsed {
  width: var(--sidebar-collapsed-width);
}

/* Toggle button (desktop) */
.toggle-btn {
  position: absolute;
  top: 16px;
  right: -14px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-secondary);
  cursor: pointer;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 10px;
  backdrop-filter: blur(10px);
}
.toggle-btn:hover {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}
.toggle-icon {
  transition: transform 0.3s ease;
  display: inline-block;
}
.collapsed .toggle-icon {
  transform: rotate(180deg);
}

/* Mobile close button */
.mobile-close-btn {
  display: none;
  position: absolute;
  top: 16px;
  right: 16px;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: var(--bg-hover);
  color: var(--text-secondary);
  cursor: pointer;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}
.mobile-close-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;
}
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.logo-text {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.sidebar-nav {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}
.nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 10px;
  border-radius: 10px;
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 14px;
  transition: all 0.2s;
  cursor: pointer;
  white-space: nowrap;
}
.sidebar:not(.collapsed) .nav-item {
  justify-content: flex-start;
  padding: 10px 12px;
}
.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.nav-item.active {
  background: var(--accent-glass);
  color: var(--accent);
  font-weight: 500;
}
.nav-icon { font-size: 18px; flex-shrink: 0; }
.sidebar-divider {
  height: 1px;
  background: var(--border-color);
  margin: 4px 8px;
  flex-shrink: 0;
}
.sidebar-footer-placeholder {
  margin-top: auto;
  padding: 8px;
  flex-shrink: 0;
}

/* ─── Mobile drawer mode ─── */
@media (max-width: 768px) {
  .sidebar {
    width: 260px !important;
    transform: translateX(-100%);
    transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    border-right: 1px solid var(--border-color);
  }
  .sidebar.mobile-open {
    transform: translateX(0);
  }
  .toggle-btn {
    display: none;
  }
  .mobile-close-btn {
    display: flex;
  }
  .nav-item {
    justify-content: flex-start !important;
    padding: 12px 14px !important;
  }
  .nav-label {
    display: inline !important;
  }
  .logo-text {
    display: inline !important;
  }
  .sidebar-divider {
    display: block !important;
  }
}
</style>
