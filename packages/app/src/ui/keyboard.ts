/**
 * Tells the styles how much of the page the phone's keyboard covers, so that a text box at the bottom stays in view.
 * The Android app makes the page itself shorter, and then this is 0. An iPhone only covers the page.
 */
export function followKeyboard(): void {
  const seen = window.visualViewport;
  if (!seen) return;
  const measure = () => {
    // Someone who zoomed in sees less of the page without a keyboard.
    const covered = seen.scale > 1.01 ? 0 : window.innerHeight - seen.height - seen.offsetTop;
    document.documentElement.style.setProperty('--keyboard', `${Math.max(0, Math.round(covered))}px`);
  };
  seen.addEventListener('resize', measure);
  seen.addEventListener('scroll', measure);
}
