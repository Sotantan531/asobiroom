// Measurements on the inclined sheet, in metres. The 36 cm student
// competition face is documented in ops/KYUDO-TAIKAI-SOURCES.md.
// These fine rulings are a game convention, not a scoring quantisation.
export const SEN = Object.freeze({
  spacing: 0.01,
  width: 0.001,
  centre: 0.002,
  ink: '#202626',
  paper: '#fffdf2',
  shaft: 0.0045,
});

export function measurable(d) {
  return Number.isFinite(d) && d >= 0;
}

// An arrow stopped short has no distance. Compare the original values
// even when their printed centimetres or tenths of a millimetre coincide.
export function compareMetres(a, b) {
  if (!measurable(a)) return measurable(b) ? 1 : 0;
  if (!measurable(b)) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// The same radius constructs the round mat in enteki-stand.js. This is
// a venue dimension, not a regulation size for all receiving mats.
export const MAT_RADIUS = 0.625;

export function groundMeasurements(shot) {
  if (!shot?.ground || !shot.contact || !shot.target) return {};
  const { contact, target } = shot;
  return {
    travel: Math.max(0, -contact.z),
    groundDistance: Math.hypot(contact.x - target.x, contact.y - target.y, contact.z - target.z),
  };
}

const status = row => row.fault ? 0 : row.ground ? 1 : measurable(row.distance) ? 2 : 0;
export const offMat = (row, far) => far && status(row) === 2 && row.distance > MAT_RADIUS;

// Articles 27 and 35. A landed arrow precedes a short one, and a short
// one precedes a failure to release. We stop at first ground contact.
// A far shot off the mat makes an otherwise measurable pair undecidable.
export function compareEnkin(a, b, far = false) {
  const category = status(a);
  if (category !== status(b)) return Math.sign(status(b) - category);
  if (category === 0) return 0;
  if (category === 1) {
    if (!far && measurable(a.groundDistance) && measurable(b.groundDistance))
      return compareMetres(a.groundDistance, b.groundDistance);
    return measurable(a.travel) && measurable(b.travel) ? compareMetres(b.travel, a.travel) : 0;
  }
  if (offMat(a, far) || offMat(b, far)) return 0;
  return compareMetres(a.distance, b.distance);
}

export function distanceLabel(distance, decimals = 2) {
  return measurable(distance) ? (distance * 100).toFixed(decimals) + ' cm' : '計測外';
}

export function gapLabel(a, b) {
  if (!measurable(a) || !measurable(b)) return '';
  const gap = Math.abs(a - b) * 1000;
  if (!gap) return '同距離';
  return '差 ' + (gap < 0.05 ? '0.1 mm 未満' : gap.toFixed(1) + ' mm');
}

export function linePaper(ctx, radius, pixels) {
  const scale = pixels / radius;
  const count = Math.round(radius / SEN.spacing);
  const circle = (r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r * scale, 0, 2 * Math.PI);
  };
  ctx.fillStyle = SEN.paper;
  circle(radius);
  ctx.fill();
  ctx.fillStyle = ctx.strokeStyle = SEN.ink;
  circle(SEN.centre);
  ctx.fill();
  ctx.lineWidth = SEN.width * scale;
  for (let i = 1; i <= count; ++i) {
    // The final ruling ends at the edge of the sheet, as on its 3D mesh.
    circle(Math.min(i * SEN.spacing, radius - SEN.width / 2));
    ctx.stroke();
  }
}
