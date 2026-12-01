import { useProject } from './useProject';

export function useTheme() {
  const { theme, setTheme, toggleTheme } = useProject();
  const isDark = theme === 'dark';
  return { theme, setTheme, toggleTheme, isDark };
}
