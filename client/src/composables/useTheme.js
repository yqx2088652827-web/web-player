import { ref, watch, onMounted, onUnmounted } from 'vue';

const theme = ref(localStorage.getItem('theme_mode') || 'dark'); // 'dark' | 'light' | 'system'
const resolvedTheme = ref('dark');
let mediaQuery = null;

function applyTheme(mode) {
  let effective;
  if (mode === 'system') {
    effective = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } else {
    effective = mode;
  }
  resolvedTheme.value = effective;
  document.documentElement.setAttribute('data-theme', effective);
  localStorage.setItem('theme_mode', mode);
}

function onSystemChange() {
  if (theme.value === 'system') {
    applyTheme('system');
  }
}

export function useTheme() {
  onMounted(() => {
    // Apply stored theme on mount
    const stored = localStorage.getItem('theme_mode') || 'dark';
    theme.value = stored;
    applyTheme(stored);

    // Listen for system theme changes
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', onSystemChange);
  });

  onUnmounted(() => {
    if (mediaQuery) {
      mediaQuery.removeEventListener('change', onSystemChange);
    }
  });

  watch(theme, (val) => {
    applyTheme(val);
  });

  function setTheme(mode) {
    theme.value = mode;
  }

  return { theme, resolvedTheme, setTheme };
}
