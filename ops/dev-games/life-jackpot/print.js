// A still replay can leave some browsers without an idle slice for PNG
// encoding. Keep the foreground paint queue alive only while exporting. If
// the encoder fails or never calls back, take one synchronous snapshot.
export function png(canvas, signal) {
  return new Promise((resolve, reject) => {
    let settled = false,
      frame,
      timer;
    function settle(blob, error) {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      if (error) reject(error);
      else resolve(blob);
    }
    function cancel() {
      settle(null, new DOMException('Print cancelled', 'AbortError'));
    }
    function fallback() {
      if (settled) return;
      try {
        const url = canvas.toDataURL('image/png');
        const prefix = 'data:image/png;base64,';
        if (!url.startsWith(prefix)) throw new Error('PNG unavailable');
        const data = url.slice(prefix.length);
        let bytes;
        if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(data);
        else {
          const binary = atob(data);
          bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        }
        settle(new Blob([bytes], { type: 'image/png' }));
      } catch (e) {
        settle(null, e);
      }
    }
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel);
    function pulse() {
      frame = requestAnimationFrame(pulse);
    }
    pulse();
    timer = setTimeout(fallback, 1800);
    try {
      canvas.toBlob((blob) => (blob?.size ? settle(blob) : fallback()), 'image/png');
    } catch {
      fallback();
    }
  });
}

export function downloadPNG(file, name) {
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  }
}
