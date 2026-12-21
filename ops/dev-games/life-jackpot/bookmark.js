// A returning player's cabinet uses only the visible chapter, choices and
// completed rolls. A sealed letter must not show the job waiting inside it.
import { STAGES, JOBS, colors, EXAM_CONFIG, CONTESTS } from './catalog.js';
import { ageOf, maxIndex } from './story.js';
import { portraitFor } from './traveler.js';
import { mascot } from './stars.js';
import { assignment } from './showcase.js';
import { box, orb, glint, bloom, vertical } from './paint.js';

export function bookmark(save) {
  const { index, phase, log, life } = save;
  const [start, stage] = STAGES[index];
  const age = ageOf(start, life.edu);
  const subject = EXAM_CONFIG[phase === 'examSelect' ? life.application : save.exam?.edu]?.name || '入試';
  const scenes = {
    ready: [save.reserved ? '回転のつづき' : '次のスピン', stage],
    result: ['成長の記録', stage],
    fork: ['選択のとき', [12, 15, 18, 20].includes(start) ? '進路を選ぶ' : '活動を選ぶ'],
    examSelect: [subject, '志望校を選ぶ'],
    examReady: [subject, save.reserved ? '採点のつづき' : '試験に挑む'],
    examResult: [subject, '合否発表'],
    battleReady: ['特別イベント', save.reserved ? '勝負のつづき' : '大会に挑む'],
    battleResult: ['特別イベント', '大会の結果'],
    jobReady: ['最終選考', save.reserved ? '開封のつづき' : '未来からの手紙'],
    jobResult: ['就職決定', '人生カードへ'],
  };
  const [heading, label] = scenes[phase] || ['次の場面', stage];
  const choice = save.routeLog.at(-1)?.name;
  const role = portraitFor(
    index,
    phase,
    typeof choice === 'string' ? choice : '',
    log[index],
    phase === 'jobResult' ? JOBS[life.job?.id - 1] : null,
  );
  if (phase === 'battleReady') {
    const config = CONTESTS[save.contests[start]];
    if (config) [role.hat, role.prop] = assignment(config);
  }
  return { age, step: index + 1, heading, label, role, lights: log.map((e) => colors[maxIndex(e.v)]) };
}

// Bake the little character only when a new checkpoint is shown. It shares
// the hero artwork with the HUD and travels down the middle drum.
export function tokenFor(info) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 240;
  const c = tile.getContext('2d');
  const { hat, prop, id, bright } = info.role;
  mascot(c, 120, 124, 226, hat, prop, id, 0, { wave: 0.69, look: 0.25, cheer: !!bright });
  return { tile, lights: info.lights };
}

export function chapterLights(c, lights, time) {
  box(c, 178, 416, 219, 35, 13, vertical(c, 416, 35, '#2c2452', '#151436', '#322343'), '#ffdb69', 2);
  for (let i = 0; i < 12; i++) {
    const x = 193 + i * 17.2,
      color = lights[i];
    const current = i === lights.length;
    if (color) bloom(c, x, 434, 11, color, 0.51);
    orb(
      c,
      x,
      434,
      6.48,
      color || '#131534',
      color ? '#fff5bb' : current ? '#ffda63' : '#62699b',
      current ? 2.7 : 1.6,
    );
    if (color) orb(c, x - 1.8, 432, 2.1, '#ffffffde');
    if (current) glint(c, x, 434, 4.66 + 1.44 * Math.cos(time * 3.44), '#ffe790');
  }
}
