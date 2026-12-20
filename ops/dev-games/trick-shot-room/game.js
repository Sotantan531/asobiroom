const fail = () => {
  document.getElementById('loadTitle').textContent = '準備に時間がかかっています';
  document.getElementById('loadStatus').textContent = '通信状態を確認してもう一度お試しください。';
  document.getElementById('reload').hidden = false;
};
document.getElementById('reload').onclick = () => location.reload();
const timer = setTimeout(fail, 25000);
try {
  const [{ game }, { training }, T, C] = await Promise.all([
    import('../../hanger-toss/game.js?v=20261221'),
    import('./studio.js'),
    import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(
      () => import('../../billiards/vendor/three.module.min.js'),
    ),
    import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js').catch(
      () => import('../../bowling/cannon-es.js'),
    ),
  ]);
  game(T, C, training);
} catch (e) {
  console.warn('HANGER TOSS', e);
  fail();
} finally {
  clearTimeout(timer);
}
