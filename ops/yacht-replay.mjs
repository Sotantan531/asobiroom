// Only servers import the lookup table. Indexing uses the same order as
// yacht/test/generate-rolls.mjs. No WebAssembly, network or DB calls here.
import { faces } from './yacht-faces.mjs';

const enc = /* @__PURE__ */ new TextEncoder();
const domain = 'yacht-solo-v1/rapier-0193/r';
const lifetime = 24 * 60 * 60 * 1000;
const requireValid = (ok) => {
  if (!ok) throw Error('roll_history');
};
// A replay belongs to its solver version for the lifetime of the ticket.
// Earlier messages remain byte-for-byte identical for saved games.
const supported = (v) => v === 1 || v === 2 || v === 3;
const message = (owner, id, time, axes, v) => enc.encode(JSON.stringify([domain + v, owner, id, time, axes]));

// The collision shape is cube-symmetric. Six proper rotations send each
// possible upward axis to all six face labels exactly once, independently
// of the finite trajectory sample. Reject the incomplete interval.
const labels = ['123456', '231645', '312564', '564312', '645231', '456123'];
export function faceAt(face, rotation) {
  return Number(labels[rotation][face - 1]);
}
function drawAxes() {
  const out = new Uint8Array(72);
  const words = new Uint16Array(48);
  let i = 0;
  while (i < out.length) {
    crypto.getRandomValues(words);
    for (const word of words) {
      if (word >= 8 * 7776) continue;
      const value = word % 7776;
      out[i++] = value & 255;
      out[i++] = value >>> 8;
      if (i === out.length) break;
    }
  }
  return btoa(String.fromCharCode(...out));
}
function signingKey(secret) {
  requireValid(typeof secret === 'string' && secret.length >= 32);
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, [
    'sign',
    'verify',
  ]);
}

// The authenticator doubles as the 36 fixed server draws. Slots are addressed
// by turn and roll so skipping a reroll never advances another turn's stream.
export async function issueRolls(secret, owner, id, v = 1) {
  requireValid(supported(v));
  const time = Date.now();
  const axes = drawAxes();
  const bytes = await crypto.subtle.sign('HMAC', await signingKey(secret), message(owner, id, time, axes, v));
  return { v, time, axes, draws: btoa(String.fromCharCode(...new Uint8Array(bytes))) };
}

export async function verifyRolls(secret, owner, entry, previewTables) {
  const { id, proof, hands, mode, board } = entry;
  requireValid(board === 'yacht-solo-v1' && mode === 'solo' && Array.isArray(hands) && hands.length === 12);
  const { v, time, axes, draws, turns } = proof ?? {};
  const age = Date.now() - time;
  // The shared standings service has only the original table. The DEV
  // Worker supplies a fixed set of loaders, never a client-provided table.
  requireValid(supported(v) && (v === 1 || typeof previewTables?.[v] === 'function'));
  requireValid(Number.isSafeInteger(time) && age >= 0 && age <= lifetime);
  requireValid(
    typeof draws === 'string' && draws.length === 88 && Array.isArray(turns) && turns.length === 12,
  );
  requireValid(typeof axes === 'string' && axes.length === 96);
  const orientations = atob(axes);
  requireValid(orientations.length === 72);
  const raw = atob(draws);
  requireValid(raw.length === 64 && btoa(raw) === draws);
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  requireValid(
    await crypto.subtle.verify('HMAC', await signingKey(secret), bytes, message(owner, id, time, axes, v)),
  );
  const table = v === 1 ? faces : (await previewTables[v]()).faces;
  requireValid(typeof table === 'string' && table.length === faces.length);
  for (let t = 0; t < 12; t++) {
    const rows = turns[t];
    requireValid(Array.isArray(rows) && rows.length >= 1 && rows.length <= 3);
    let dice = 0;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      requireValid(Array.isArray(row) && row.length === 4);
      const [hold, level, seed, outcome] = row;
      requireValid(Number.isInteger(hold) && hold >= 0 && hold < 31 && (r !== 0 || hold === 0));
      requireValid(Number.isInteger(level) && level >= 0 && level < 17);
      let free = 5;
      for (let j = 0; j < 5; j++) free -= (hold >> j) & 1;
      const pos = t * 3 + r;
      let rotation = orientations.charCodeAt(pos * 2) | (orientations.charCodeAt(pos * 2 + 1) << 8);
      requireValid(rotation < 7776);
      const slot = bytes[pos] | (((bytes[36 + (pos >> 2)] >> (2 * (pos & 3))) & 3) << 8);
      const index = ((free - 1) * 17 + level) * 1024 + slot;
      requireValid(seed === Math.imul(index + 1, 0x9e3779b1) >>> 0);
      let rolled = table.charCodeAt(index * 2) | (table.charCodeAt(index * 2 + 1) << 8);
      for (let j = 0; j < 5; j++) {
        if (hold & (1 << j)) continue;
        const shift = j * 3;
        dice = (dice & ~(7 << shift)) | (faceAt(rolled & 7, rotation % 6) << shift);
        rotation = Math.floor(rotation / 6);
        rolled >>>= 3;
      }
      requireValid(dice === outcome);
    }
    const hand = hands[t];
    requireValid(Array.isArray(hand) && hand.length === 2 && Array.isArray(hand[1]) && hand[1].length === 5);
    for (let j = 0; j < 5; j++) requireValid(hand[1][j] === ((dice >>> (j * 3)) & 7));
  }
}
