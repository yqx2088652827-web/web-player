<template>
  <div class="app-layout">
    <Sidebar
      :collapsed="sidebarCollapsed"
      :mobile-open="mobileSidebarOpen"
      @toggle-sidebar="sidebarCollapsed = !sidebarCollapsed"
      @close-mobile="mobileSidebarOpen = false"
    />
    <!-- Mobile backdrop overlay -->
    <transition name="overlay-fade">
      <div
        v-if="mobileSidebarOpen"
        class="mobile-overlay"
        @click="mobileSidebarOpen = false"
      ></div>
    </transition>
    <!-- Hamburger button (mobile only) -->
    <button class="hamburger-btn" @click="mobileSidebarOpen = !mobileSidebarOpen" aria-label="切换菜单">
      <span class="hamburger-line" :class="{ open: mobileSidebarOpen }"></span>
      <span class="hamburger-line" :class="{ open: mobileSidebarOpen }"></span>
      <span class="hamburger-line" :class="{ open: mobileSidebarOpen }"></span>
    </button>
    <main class="main-content" :class="{ collapsed: sidebarCollapsed, 'mobile-open': mobileSidebarOpen }">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <div class="toast-container">
      <div v-for="msg in messages" :key="msg.id" class="toast" :class="msg.type">
        {{ msg.text }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, provide, watch } from 'vue';
import Sidebar from '@/components/Sidebar.vue';

const messages = ref([]);
const sidebarCollapsed = ref(localStorage.getItem('sidebarCollapsed') === 'true');
const mobileSidebarOpen = ref(false);
let toastId = 0;

function showToast(text, type = 'info', duration = 3000) {
  const id = ++toastId;
  messages.value.push({ id, text, type });
  setTimeout(() => {
    messages.value = messages.value.filter(m => m.id !== id);
  }, duration);
}

// Persist sidebar state
watch(sidebarCollapsed, (val) => {
  localStorage.setItem('sidebarCollapsed', val);
});

provide('showToast', showToast);
provide('mobileSidebarOpen', mobileSidebarOpen);
</script>

<style scoped>
.app-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}
.main-content {
  flex: 1;
  margin-left: var(--sidebar-width);
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--bg-primary);
  transition: margin-left 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.main-content.collapsed {
  margin-left: var(--sidebar-collapsed-width);
}
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
.toast-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
.toast {
  padding: 12px 24px;
  border-radius: 12px;
  font-size: 14px;
  color: #fff;
  animation: slideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  backdrop-filter: blur(20px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.25);
  border: 1px solid rgba(255,255,255,0.1);
  pointer-events: auto;
}
.toast.info { background: rgba(0, 161, 214, 0.85); }
.toast.success { background: rgba(52, 199, 89, 0.85); }
.toast.error { background: rgba(229, 57, 53, 0.85); }
.toast.warning { background: rgba(255, 145, 0, 0.85); }
@keyframes slideIn {
  from { transform: translateX(120%) scale(0.9); opacity: 0; }
  to { transform: translateX(0) scale(1); opacity: 1; }
}

/* ─── Mobile overlay ─── */
.mobile-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 99;
}
.overlay-fade-enter-active,
.overlay-fade-leave-active {
  transition: opacity 0.3s ease;
}
.overlay-fade-enter-from,
.overlay-fade-leave-to {
  opacity: 0;
}

/* ─── Hamburger button (mobile only) ─── */
.hamburger-btn {
  display: none;
  position: fixed;
  left: 12px;
  top: 12px;
  z-index: 101;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  backdrop-filter: blur(20px);
  cursor: pointer;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: background 0.2s;
}
.hamburger-btn:hover {
  background: var(--bg-hover);
}
.hamburger-line {
  display: block;
  width: 18px;
  height: 2px;
  background: var(--text-primary);
  border-radius: 2px;
  transition: all 0.3s ease;
  transform-origin: center;
}
.hamburger-line.open:nth-child(1) {
  transform: translateY(6px) rotate(45deg);
}
.hamburger-line.open:nth-child(2) {
  opacity: 0;
}
.hamburger-line.open:nth-child(3) {
  transform: translateY(-6px) rotate(-45deg);
}

/* ─── Mobile responsive ─── */
@media (max-width: 768px) {
  .main-content {
    margin-left: 0 !important;
  }
  .hamburger-btn {
    display: flex;
  }
  .toast-container {
    top: auto;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    right: auto;
    align-items: center;
  }
  .toast {
    animation: slideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    text-align: center;
    white-space: nowrap;
  }
}
@keyframes slideUp {
  from { transform: translateY(20px) scale(0.9); opacity: 0; }
  to { transform: translateY(0) scale(1); opacity: 1; }
}
</style>
