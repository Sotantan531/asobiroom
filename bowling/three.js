// Prefer the lane's existing import map. Offline or on a browser blocking
// the CDN, keep all scene builders on the same vendored Three namespace.
export const T = await import('three').catch(() => import('../billiards/vendor/three.module.min.js'));
