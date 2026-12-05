export function scrollToOpenedSection() {
  window.setTimeout(() => {
    document.querySelector('[data-opened-section]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 50);
}
