// Compare entire normalized spellings. No prefix, fuzzy or substring acceptance.
function kana(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s・]/gu, '')
    .replace(/[ァ-ヶ]/gu, c => String.fromCharCode(c.charCodeAt(0) - 96));
}

const spellings = {};
for (const line of [
  'あいうえお a i u e o', 'かきくけこ ka ki ku ke ko', 'がぎぐげご ga gi gu ge go',
  'さしすせそ sa shi/si su se so', 'ざじずぜぞ za ji/zi zu ze zo',
  'たちつてと ta chi/ti tsu/tu te to', 'だぢづでど da di/ji du/zu de do',
  'なにぬねの na ni nu ne no', 'はひふへほ ha hi fu/hu he ho',
  'ばびぶべぼ ba bi bu be bo', 'ぱぴぷぺぽ pa pi pu pe po',
  'まみむめも ma mi mu me mo', 'やゆよ ya yu yo', 'らりるれろ ra ri ru re ro',
  'わをゔ wa wo/o vu', 'ぁぃぅぇぉ xa/la xi/li xu/lu xe/le xo/lo',
]) {
  const [letters, ...options] = line.split(' ');
  [...letters].forEach((letter, i) => { spellings[letter] = options[i].split('/'); });
}
for (const [stem, options] of Object.entries({
  き:'ky', ぎ:'gy', し:'sh/sy', じ:'j/zy/jy', ち:'ch/ty/cy', ぢ:'dy/j',
  に:'ny', ひ:'hy', び:'by', ぴ:'py', み:'my', り:'ry',
})) {
  [...'ゃゅょ'].forEach((end, i) => {
    spellings[stem + end] = options.split('/').map(c => c + 'auo'[i]);
  });
}
for (const entry of [
  'ふぁ fa', 'ふぃ fi', 'ふぇ fe', 'ふぉ fo', 'てぃ thi/ti', 'でぃ dhi/di',
  'とぅ twu/tu', 'どぅ dwu/du', 'しぇ she/sye', 'じぇ je/jye', 'ちぇ che/tye',
  'うぃ wi', 'うぇ we', 'うぉ wo', 'つぁ tsa', 'つぃ tsi', 'つぇ tse', 'つぉ tso',
  'ゔぁ va', 'ゔぃ vi', 'ゔぇ ve', 'ゔぉ vo',
]) {
  const [pair, alternatives] = entry.split(' ');
  spellings[pair] = alternatives.split('/');
}

// Match by syllable. Expanding all combinations would be exponential for long names.
function romanMatch(reading, input) {
  let offsets = [0];
  let vowel = '';
  for (let i = 0; i < reading.length; i++) {
    let options;
    const c = reading[i];
    const next = reading[i + 1];
    const pair = spellings[c + next];
    if (c === 'ん') {
      options = (next && 'あいうえおやゆよなにぬねの'.includes(next))
        ? ["n'", 'nn'] : ['n', 'nn', "n'"];
      if (next && 'なにぬねの'.includes(next)) options.push('n');
      if (next && 'ばびぶべぼぱぴぷぺぽまみむめも'.includes(next)) options.push('m');
      vowel = '';
    } else if (c === 'ー') {
      options = ['-', vowel];
      if (vowel === 'o') options.push('u');
    } else if (c === 'っ') {
      options = ['xtu', 'ltu', 'xtsu', 'ltsu'];
      const consonant = spellings[reading.slice(i+1, i+3)] || spellings[next] || [];
      for (const s of consonant) options.push(s[0]);
      if (next === 'ち') options.push('t');
      vowel = '';
    } else {
      options = pair || spellings[c];
      if (!options) return false;
      if (pair) i++;
      if (!pair && c === 'う' && vowel === 'o') options = ['u', 'o'];
      vowel = options[0].at(-1);
    }
    const nextOffsets = new Set();
    for (const pos of offsets) {
      for (const option of options) {
        if (input.startsWith(option, pos)) nextOffsets.add(pos + option.length);
      }
    }
    if (!nextOffsets.size) return false;
    offsets = [...nextOffsets];
  }
  return offsets.includes(input.length);
}

export function matches(question, input, voice = false) {
  if (typeof input !== 'string' || input.length > 120) return false;
  const value = kana(input);
  if (!value) return false;
  // A recognizer may convert a valid spoken reading to the original text.
  // A keyboard answer, on the other hand, must supply the actual pronunciation.
  if (question.genre === '漢字' && value === kana(question.text)) return voice === true;
  const roman = /^[a-z'āēīōū-]+$/u.test(value)
    ? value.replace(/[āēīōū]/gu, c => ({ā:'aa', ē:'ee', ī:'ii', ō:'ou', ū:'uu'})[c]) : '';
  return [question.answer, question.reading, ...question.aliases].some(name => {
    const expected = kana(name);
    return expected === value || (roman && romanMatch(expected, roman));
  });
}
