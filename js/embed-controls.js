export function installEmbedControls(parentOrigin) {
  const controls = { forward: false };
  if (window.parent === window || !parentOrigin) return controls;
  let origin;
  try {
    const url = new URL(parentOrigin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== parentOrigin) {
      throw new TypeError('parentOrigin must be an HTTP(S) origin');
    }
    origin = url.origin;
  } catch (error) {
    console.error('Invalid Moon surface parent origin; embedded controls are disabled.', error);
    return controls;
  }
  const ready = () => window.parent.postMessage({ type: 'moon-surface:controls-ready' }, origin);
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'moon-surface:hello') ready();
    else if (data.type === 'moon-surface:key' && data.code === 'KeyW' && typeof data.pressed === 'boolean') {
      controls.forward = data.pressed;
    }
  });
  ready();
  return controls;
}
