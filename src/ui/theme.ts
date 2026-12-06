export type Theme = 'studio' | 'night' | 'concert' | 'paper' | 'contrast';

export const THEMES: Array<{ value: Theme; label: string; hint: string }> = [
  { value: 'studio', label: 'Studio', hint: 'Jasny i nowoczesny' },
  { value: 'night', label: 'Noc', hint: 'Ciemny, nie męczy oczu wieczorem' },
  { value: 'concert', label: 'Koncert', hint: 'Czerń ze złotem' },
  { value: 'paper', label: 'Papier', hint: 'Ciepły, jak nuty na papierze' },
  { value: 'contrast', label: 'Kontrast', hint: 'Najwyraźniejsze kolory i większe litery' },
];

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  // Android colours the status bar above the app with this value.
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = getComputedStyle(root).getPropertyValue('--bar').trim();
}
