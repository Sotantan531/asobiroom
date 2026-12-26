// One hand (hito-te) belongs to one archer. Neither the team's accumulated
// shot count nor an adjacent archer can determine which shaft is in hand.
import { T, vec, smooth, lerp } from './engine.js?v=kyudo20261227';
import { LENGTH, NOCK_X, NOCK_Y, BRACE, POWER_STROKE } from './anchor.js?v=kyudo20261227';
import { TEMPO } from './flight.js?v=kyudo20261227';
import { toriyumi, carryRotation } from './toriyumi.js?v=kyudo20261227';
import { HAYA_SLOT, OTOYA_SLOT, RIGHT_SLOT } from './hands.js?v=kyudo20261227';
import { formFor } from './shooting-profile.js?v=kyudo20261227';
import { YUGAMAE, readyCue, yugamae } from './yugamae.js?v=kyudo20261227';

export function arrowKind(row, goal) {
  if (row >= goal) return 'empty';
  if (row % 2) return 'otoya';
  return row + 1 < goal ? 'haya' : 'single';
}

// Extend the visual preparation by whole cycles of the breath indicator.
// This preserves the shared referee clock, timing and focus on the network.
export const prepTime = kind => TEMPO.prep + 1.3 * (kind === 'haya' ? 14 : 12);
export const readyAt = kind => prepTime(kind) - YUGAMAE;
const forward = vec(0, 0, -1), up = vec(0, 1, 0);
const identity = new T.Quaternion();
const reversed = new T.Quaternion().setFromAxisAngle(up, Math.PI);
const carryTail = LENGTH - 0.095;
const fingerTail = LENGTH - 0.148;
const plateTail = LENGTH - 0.028;
// Unlike the single draw from the plate with a mitsugake, the yotsugake
// changes grip to the shaft, closer to the point than the initial pull.
const shaftTail = LENGTH - .115;
const over = (t, a, b) => smooth((t - a) / (b - a));
const arc = u => 4 * u * (1 - u);

// The two shafts fan just enough at the feathers to keep them clear.
// They settle into parallel slots before the right hand lets go.
function pairInHand(point, dir, spread) {
  const offset = vec(0, lerp(-0.018, OTOYA_SLOT[1] - HAYA_SLOT[1], spread), 0.012 * (1 - spread));
  const axis = dir.clone();
  axis.y += 0.035 * (1 - spread);
  axis.normalize();
  return { nock: point.clone().add(offset).addScaledVector(axis, -carryTail), dir: axis };
}

export function nockingCue(kind, t, style, shooting) {
  const pair = kind === 'haya';
  const name = pair ? '甲矢' : kind === 'otoya' ? '乙矢' : '矢';
  if (t < 1.75) return ['胴造り', 'DOZUKURI', '足を据えたまま、体の中央に弓を立てる。'];
  if (t < 2.7) return ['弦返し', 'TSURUGAESHI', '弓を立てたまま、弦を返す。'];
  if (t < 4.65) return ['矢番え', 'YATSUGAE', pair ? '甲矢は左手の人差し指と中指の間、乙矢は薬指と小指の間に預ける。' : name + 'を左手の人差し指と中指の間に預ける。'];
  if (t>=8.64 && t<8.95) return ['矢番え', 'YATSUGAE', '筈を押さえたまま、本弭を左膝の辺りまで下ろす。'];
  if (t < 5.6 || (t >= 9.1 && t < 9.48)) return ['矢番え', 'YATSUGAE', 'いったん右手を腰へ戻す。'];
  if (t < 8.7) return [name + 'を番える', 'YATSUGAE', name + 'を送り、筈を中仕掛けに合わせる。'];
  if (pair && shooting?.glove===4 && t<12.05) return ['取り矢', 'TORIYA', t<10.5
    ? '手の甲を上にして、乙矢を少し引き出す。' : '射付節の辺りを薬指と小指で挟んで抜き取り、腰へ戻す。'];
  if (pair && t < 11.9) return ['取り矢', 'TORIYA', t < 10.5 ? '右手の甲を下にし、薬指と小指で乙矢の板付を取る。' : '乙矢を一度に抜き、右手を腰へ戻す。'];
  if (t < readyAt(kind)) return ['胴造り', 'DOZUKURI', '弦と鼻筋を揃え、矢の水平を確かめる。'];
  return readyCue(t - readyAt(kind), style === 'shamen', shooting);
}

// Seconds from the end of ashibumi. All contact sites are solved in the
// archer's local coordinates. Only the featured archer needs a world offset.
export function prepareBow(actor, ready, kind, t, x = 0, floor = 0) {
  const rest = toriyumi(actor), pair = kind === 'haya';
  const f=formFor(actor.person), four=f.glove===4;
  const base = vec(x, floor, 0);
  const raise = over(t, 0.1, 1.75), flip = over(t, 1.8, 2.6);
  const place = over(t, 2.7, 4.55), back = over(t, 4.65, 5.55);
  const reach = over(t, 5.65, 6.5), feed = over(t, 6.5, 7.28);
  const regrip = over(t, 7.28, 7.9), seat = over(t, 7.9, 8.64);
  const take = over(t,9.48,four?10.12:10.5);
  const pull = four?.071*over(t,10.12,10.48):0;
  const change = over(t,10.48,10.93);
  const extract = four?over(t,10.98,12.05):over(t,10.58,11.88);
  const finish = t - readyAt(kind);
  const { hook, set, turn, hands: setting } = yugamae(finish, actor.person?.style === 'shamen', actor.person?.shooting);
  // Standing form: work at shoulder height. Descend as one unit
  // with the nock secured before returning the right hand to the hip.
  const knee = over(t,8.65,8.95);
  const level = vec(0.122, lerp(1.302,1.146,knee) * actor.scale, -BRACE);
  const grip = rest.grip.clone().lerp(level, raise);
  grip.x += 0.044 * arc(raise);
  grip.y += 0.062 * arc(raise);
  grip.lerp(ready.grip.clone().sub(base), set);
  const alignment = carryRotation(rest, identity, raise).slerp(ready.rotation, set);
  const rotation = carryRotation(rest, reversed, raise).slerp(identity, flip).slerp(ready.rotation, set);
  const stretch = ready.stretch * set;
  const upper = vec().fromArray(HAYA_SLOT).add(level);
  const lower = vec().fromArray(OTOYA_SLOT).add(level);
  const serving = vec(NOCK_X, NOCK_Y, BRACE + POWER_STROKE * stretch).applyQuaternion(rotation).add(grip);

  // Approach in an arc. Bring the tips across only after the nocks
  // clear the forearm. Seat the shafts in the spaces between the fingers.
  const palm = rest.palm.clone().lerp(upper.clone().addScaledVector(forward, carryTail - fingerTail), place);
  palm.x += 0.156 * arc(place);
  palm.y -= 0.09 * arc(place);
  const dir = rest.dir.clone().lerp(forward, over(t, 2.7, 4.22));
  dir.y = rest.dir.y * (1 - over(t, 2.65, 3.4));
  dir.normalize();
  let nock = palm.clone().addScaledVector(dir, -carryTail);
  const hands = {
    // The palm pivot is the upper shaft during the carry and feed.
    // Engage the thumb and index pads only while they bear the shaft.
    pinch: (1-over(t,4.58,4.93))+over(t,6.12,6.5)*(1-over(t,7.28,7.49))
      + over(t,7.7,7.9)*(1-over(t,8.95,9.25)),
    hold: t<4.55?'right':t<6.5?'left':t<8.64?'feed':'serving',
    carry: 1 - raise, rightCarry: 1 - over(t, 2.7, 3.28),
    slots: over(t, 3.32, 4.28) * (1 - (pair ? over(t, 10.75, 11.35) : feed)),
    glance: over(t, 2.45, 3.5) * (1 - over(t, 8.65, 9.1)),
  };
  if (pair && t < (four?10.98:10.58)) {
    hands.spare = t < 4.55 ? pairInHand(palm, dir, place)
      : { nock: lower.clone().addScaledVector(forward, -fingerTail-pull), dir: forward };
  }
  if (t >= 4.55) {
    // The left fingers retain both shafts during the return to the hip.
    // Feed the upper shaft across the thumb, take the nock and seat it.
    const slider = upper.clone().lerp(vec(NOCK_X, NOCK_Y, 0).add(level), feed);
    nock = slider.clone().addScaledVector(forward, -lerp(fingerTail, 0.546, feed)).lerp(serving, seat);
    palm.lerp(rest.palm, back);
    palm.x += 0.015 * arc(back);
    palm.lerp(nock.clone().addScaledVector(forward, 0.36 * (1 - regrip)), reach);
    palm.x += 0.025 * arc(reach) + 0.022 * arc(regrip);
    if (t > 8.68) {
      const returnToHip = over(t, 8.95, 9.48);
      palm.lerp(rest.palm, returnToHip);
      palm.x += 0.045 * arc(returnToHip);
      if (pair) {
        // The left fingers retain the spare during the change of grip.
        // Only then transfer the pivot to the gap on the drawing hand.
        const site=four?lerp(.704,shaftTail,change):plateTail;
        const plate = lower.clone().addScaledVector(forward,site-fingerTail-pull);
        palm.lerp(plate, take);
        const free = over(extract, 0.35, 1);
        palm.z = lerp(palm.z, rest.palm.z, extract);
        palm.x = lerp(palm.x, rest.palm.x, free) + 0.063 * arc(free);
        palm.y = lerp(palm.y, rest.palm.y, free);
        palm.x += 0.147 * arc(take);
        palm.y -= 0.061 * arc(take);
        hands.supinate = four ? -over(t,9.45,10.08)*(1-over(t,11.29,12.04))
          : over(t, 9.45, 10.3) * (1 - over(t, 11.15, 11.83));
        hands.pin = over(t,9.8,four?10.12:10.48) * (1-free);
        hands.transfer = four ? arc(change) : 0;
        // The thumb seats after the spare has been secured.
      }
      hands.hook = hook;
      palm.lerp(serving, hook);
      palm.x += 0.104 * arc(hook);
    }
  }
  if (finish >= 0) Object.assign(hands, setting);
  if (seat === 1) dir.copy(forward).applyQuaternion(rotation);
  return {
    grip: grip.add(base), palm: palm.add(base), nock: nock.add(base), dir, rotation, alignment,
    stretch, bodyStretch: stretch, snap: 0, nocked: over(t, 8.4, 8.64), hands, turn,
  };
}

// The spare is a visual shaft, separate from both the shot pool and the
// replay projectile. Reconstruct its grip after the wrist has been posed.
export function sparePose(a, motion, lower) {
  if (motion?.kind !== 'haya' || motion.phase === 'exit') return null;
  if (motion.phase === 'enter' || motion.phase === 'waiting') {
    const rest = toriyumi(a);
    return rest.pair ??= pairInHand(rest.palm, rest.dir, 0);
  }
  if (motion.spare) return motion.spare;
  const at = vec().fromArray(RIGHT_SLOT).applyQuaternion(a.right.quaternion).add(a.right.position);
  // Start horizontally at the hip. As the glove turns to the string,
  // angle the nock outwards and down so it clears the lifted forearm.
  const hook = motion.phase === 'prep' ? motion.hook || 0 : 1;
  const dir = vec(-0.37 * hook, 0.24 * hook, -1).normalize();
  const settle = over(lower, 0.55, 1);
  if (lower>.26) {
    at.lerp(a.handR, settle);
    // A long feathered shaft sweeps a large arc about the right hand.
    // Start turning it as the arm descends, not just at the hip. A
    // spherical interpolation avoids a velocity spike near halfway.
    const rotation = new T.Quaternion().setFromUnitVectors(dir,toriyumi(a).dir);
    dir.applyQuaternion(new T.Quaternion().slerp(rotation,over(lower,.26,.98)));
  }
  return { nock: at.addScaledVector(dir, -lerp(formFor(a.person).glove===4 ? shaftTail : plateTail, carryTail, settle)), dir };
}
