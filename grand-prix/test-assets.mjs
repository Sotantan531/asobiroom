// Build checks only. Do not publish this module in the GP asset manifest.
// Exact DEV dependencies for the three additional disciplines. Game source
// hashes are checked for drift, but the normal launchers are never served
// by Grand Prix or run inside the sandbox.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const roots={
  '/asobi-raster.js': '11ee1fd441b37d5acda8dc5773e3df36e901db4b783269f80fd5fe402f09c8c3',
  '/billiards/vendor/three.core.min.js': '295a28f4a9786dd24a2a357a4ce90921eb041127e53a508335b9a0556c1e0875',
  '/billiards/vendor/three.module.min.js': '979c1ae4b0579c9901eacf797602c0b46df129d87102c6443d14be4a1f790b70',
  '/billiards/game.js': '48c9e3382488c7597a42fe58db8d5620496531bfbd5cd21b61a43054802ddb27',
  '/bowling/game.js': '5de9ef0aa94e39fd86d388dc6d5619a834762865977a5177c3dfcf2763b4fbda',
  '/kyudo-range/game.js': '253afc063205b4360d45835bebc98e70f8d031db162ba6cb5d40906f78bbaf8f'
};
const copies={
  '/asobi-mesh.js': '4dbea36ec3a999e1fd4caedba30b9e305e42b9e97815b002e3a2041b4afc7006',
  '/billiards/club.js': 'd58d073a2c9d30011764a7687eb33b75d76ccdc0564874648a30158c55b5a43a',
  '/billiards/controls.js': 'effac44f3283e4c211b910541d1d3db0df0556c5846990bcd8b02d3b50907425',
  '/billiards/craft.js': '9167f8e0befa5a67657d174869109d3bb3b8d2f99b063d0f7b77a60c8c2f8349',
  '/billiards/equipment.js': 'cd322edd0cb86d84fdcc0d29f70950f5be66c4046ade84e7ab056f74742aec65',
  '/billiards/finish.js': 'f622253106eff25f74ad70ce42d714c3d906c9ce4a007918e995f4f86ae0a86f',
  '/billiards/ink.js': 'ab7d6496df2ddab3f95ba1782f421ee486bb82730aa44ceb982ede2bf078a9b1',
  '/billiards/lens.js': 'fd5319d7ddfccb2b67efe8155b2446f264ddb7d85ec0946e0410bf75ce81dd6e',
  '/billiards/lounge.js': '4510042639ecd770e53c7342c8f2fc8624bba5840cddfcc43ed4271893d85d01',
  '/billiards/motion.js': '538299d29c981c399118f71872a66f94ebe6dc2c5c16b8a7ed64ba0244d47f5a',
  '/billiards/physics.js': 'e1a3fa9009feed59d10722bc7a714020c97fa63231112d13251824f986f1dce1',
  '/billiards/plan.js': '1e54bab7e665ae5fd8bdf01ce96223e758583e5df7f80c098b6431b9420276fd',
  '/billiards/software.js': 'a66936db86227f80832d520f283aa3894314ed49263b3a0dcb9e75e1010d5007',
  '/billiards/surface.js': '531ba8320e83ab801e199112284fbc6498cf5dd2643e7668e384237e20c01726',
  '/billiards/table.js': 'aeb07fa43fd2513ed51e6339a4d9b5a5bdde67bdf47a2ae6582c23a08e9868df',
  '/billiards/view.js': '68ac2881f5ab2892b7df3605a50c90ebbbbd0d6cf6e103af1de919c286d345f8',
  '/bowling/CANNON-LICENSE.txt': '4714d0272f50cb21fe46fe29333c7c600d3c85b5ebd2a80f4db07e8cfccbf5b2',
  '/bowling/ambient.js': 'f311056cff6bf6d1484f6018ed55381280ae57101d89c531101ff371a0e16e45',
  '/bowling/camera.js': '794293947a634388d8f9d9f8a62153a3f8d86881843013820197ea1f766cad91',
  '/bowling/cannon-es.js': 'f0700cbd3a482954949b9d58c1b0f76dcc74767750297647a39d8c40dd63d37c',
  '/bowling/delivery.js': '72635fd61a8861d16645c6a9398f04eebcb7bc4d5c23eed98bc5f924e653f3fc',
  '/bowling/enamel.js': '427a616a11ed0d2db6a7fe419c6f72d68a96f1c7ab4ae0f3f78bf672f88a67a4',
  '/bowling/ink.js': '69fe0397513bd36a7f416918cc64e46d3ea8fce4029287b24d71e345f9cdc631',
  '/bowling/lane.js': 'c971d149f859b51d4d142cdffd75a7a078798de5f19c4f4b0751285c81159d47',
  '/bowling/neighbors.js': 'aadf046d9318cabb5675c05c248cc2d12f3a36589af0e8b702850c0d0146cca7',
  '/bowling/physics.js': '9741714f1c2c8353b9fba37833d86a9a5e43ad956438b16c1fdeadae5019b7b2',
  '/bowling/reflections.js': '7f57ec73dfe595486b64fcf2ac9ee4ed68fc6f901699761e9321b2bc33857d16',
  '/bowling/resin.js': '53bc00f6fbc68fcb85c348f21ffb21dbe4d6a04efc52f1cd41a60153d364f89c',
  '/bowling/score.js': 'c7e47c0509c4d1fbd812de4d61ac71de5a6696eee0908e8a458bf4860e32078d',
  '/bowling/software.js': '66ee6bdbeb3180c9fca7a16733da2c366f8d2dc0a06abf9a8ed29e41120716ad',
  '/bowling/three.js': '5a8926b75997534d544a055756cb285b66f3be31504ad7525bb1d7fd7e132781',
  '/bowling/varnish.js': '2fdc3a4e70b0b497f00b1923ed82c25bf0b0693683a02fb9546e76aa407d47df',
  '/bowling/view.js': '17fd755b71e26322e26c089db5057d7a954406fadf5e0fca85e2633917ca6f4c',
  '/kyudo-range/anchor.js': 'ae4c80864d253a70a0b6cd44b48192ebc686d978fad70bd8018af9c6e186a582',
  '/kyudo-range/archers.js': 'cc8f5e8d12c05226850084a144a4d442734704b6db432a0652fcf47d76de9f68',
  '/kyudo-range/arena.js': '0ec2c6823c497d27298b7a5c11c463f9b18a0597acada635c391e21fb2e378d3',
  '/kyudo-range/azuchi.js': 'faa5cc1e538d9c6e02bf7cd0bea061ceba995a548148d91e761bf1b8ef3bdaf1',
  '/kyudo-range/bows.js': '498233a12eb1c63da8bdf856fd4d6d2aff562f15e53dfdba69b91347a8fd7292',
  '/kyudo-range/competition.js': '28766cbf733eebca435146bd194f3fadc379e46768b3f2b687b33d7d809cf520',
  '/kyudo-range/dojo.js': 'de67a309c89253e24b0442263c080715d780336a65c853ba3f8c923c3e65df62',
  '/kyudo-range/draw-control.js': '2b11c6f9a6bfe52541a6920f59cf015235bf45abf3a9fc14ce65bab9583a45ba',
  '/kyudo-range/engine.js': 'ae190ee9c319a5f4c7229e47c6447cb6f5659ffc3528753fc1e5437b71d281e9',
  '/kyudo-range/enteki-field.js': 'a998f150cab6ccb54a8257e48f1120d181f9ec610e2ba30c3095200ed7d3da8e',
  '/kyudo-range/enteki-stand.js': '47450f2fb284baa5549a3a74b365c7ddaee4b4be7ba2bec775e5e800a2302e6e',
  '/kyudo-range/enteki.js': 'f5a93a7892a1e626a9913ae5174b084b69c0996be1502a525e0c8fd6da7ccae9',
  '/kyudo-range/equipment-room.js': '5f95b06a751932ef5b30eda1f2f1155d9155c400fe16e6b1b69f3553a4256174',
  '/kyudo-range/fittings.js': '997f282bb1e49804ec6f510295d555a1716dde954097ed2f70d12b6cb0f10e67',
  '/kyudo-range/flight.js': '7df1fdfeee3ae15e5d56e49ecf175ad2ad04c7005c528d150c5372c4c0a39806',
  '/kyudo-range/footwork.js': 'a9d5b05e9c78ff63d3272170561d830ac2e6855c82a8ae26c1464096be74500d',
  '/kyudo-range/form.js': 'e3ecee09720acacb4ef3125401fe534b7ad964d57f7b5d759748fa1560c5a1eb',
  '/kyudo-range/gallery.js': '8d96479c08ddce89bf5d65718439bcbc0eb48f7aa995dc785ff084da7e81f45a',
  '/kyudo-range/garb.js': '350c6c6a71a790f90eb7bd7ef23a76fcd9479ba379ce05f11d84fb9df5e2a7b5',
  '/kyudo-range/garden.js': 'f45b7fecdde7119d411b8a5f9db45aa8639e7e2294a6288a609aa19be3d21dcb',
  '/kyudo-range/gear.js': 'b5a88e20c860c4036d1da95a703617085c6f452b39a9b3a8d0919b419a3f325f',
  '/kyudo-range/hands.js': 'e21578846db021a2c67a7ca125e461ab71164cf1fc1e9cb79320f311d849483e',
  '/kyudo-range/heads.js': '61ddd09168b161c9a8a1cbb80250820eb028c145c284ac00b6272bf5583b053b',
  '/kyudo-range/ink.js': '353545bed64751078dac47ac692cb9a2812a56cc6a2db86971036e23f9a500b4',
  '/kyudo-range/lens.js': 'f0851da1bd65ac49013881f8fe0ba85fc04917a1693eabfa325882c3e813dbf7',
  '/kyudo-range/mato.js': 'ba27caec06167a4ee416698dc6eaf08aee15d9dc19b3ff63b2e613291c8a3426',
  '/kyudo-range/motion.js': '8b801c71cead0099eadb58081445ddda302cdf30e84d2c693b3693c972889c96',
  '/kyudo-range/range.js': '2d09999aa9bcfb22d905b547db2d3823e117ec35740b94ab00ca439d1f772383',
  '/kyudo-range/relief.js': '3e485e81ae7ac5c3deb20ea46b1f7bda2399be0738c88677243f796ba75a5004',
  '/kyudo-range/shitsu.js': 'e5b4cf1aa4d61a36f3c6f704020156b390e6ffc4a79f0983c5ae37fdf41c1e50',
  '/kyudo-range/shooter.js': '36e4b1471c13bcadca06eb8910c02e5815a5a1ed306092d045b3d3810e65dcc9',
  '/kyudo-range/signs.js': '78ba2a462b361b6a1f52b138fe052f9a49e14a2a8e497b5be413996efb978f8f',
  '/kyudo-range/software.js': '16f5de6fa51e5e87a3245f4902394de60bd6a294594567b5637d7d7bc2f51a34',
  '/kyudo-range/stance.js': 'f58d07f7946db6a0e7b468e2f52ba0a2d31f841ba3a104f73c9209b8abac3383',
  '/kyudo-range/stave.js': '001e6eece32527f78b2238646e6c08743b6f66da5d2777396803c723cbcef9d4',
  '/kyudo-range/tailoring.js': 'dd9d2319d5514840425e1420cc2f0879bbc261781c259a4939593f355dbb7868',
  '/kyudo-range/targets.js': '6f079f1e1bf00a522ed611139302c8d139355fd50a41870c6f0ceb10ee0601bd',
  '/kyudo-range/toriyumi.js': '0cbd9f05841bd7672f80088361712ff0d272c1eefd09cbc2003993802a184542',
  '/kyudo-range/yatsugae.js': '9da093d14b0f73c568647b81a0a312b7343ae084833a6240fb1485a1de7045ff',
  '/kyudo-range/yugamae.js': '667ace9402e479f9dd4d3bdc75f89f115790f01621323821f1fe2087ab0beec8',
  '/kyudo-range/yumi.js': '06684ac517e01b83c1152cfa9aadb2538423432bb6bcfccdaa59770a83f43526',
  '/thumbs/billiards-tile.webp': 'dba523b37921af4b223a721d3ad6a51061b766a9a0cfc41ab74ccd38a214f155',
  '/thumbs/bowling-tile.webp': 'd428c321c7e14266856a2759f8dec11ccc4608a1870481adf0d3b158f5d1b083',
  '/thumbs/kyudo-tile.webp': '66faee60b9a7a9be4c249bd0ed45c749808f0c19cb9078850e567c9eda507e86'
};
const prior={
  '/grand-prix/archive.mjs': '92ff62b8a2dab85dd5adac5c829c8da24ba9e747d35b8e29fc84e8a44b8a5152',
  '/grand-prix/daily-board.mjs': 'ddbc1b6cfc5910bb0ea7f858b8fc9ded5d5bfdb5346a7c45b52b909900f17a90',
  '/grand-prix/daily.mjs': '22a787c782214598a4886126b657b52a51024094d7fdef58783efc3d27fa48be',
  '/grand-prix/darts-frame.html': 'fd09967754356fab242d3f4f80915b8ede8bdea11e57076b2705bde09c8c98ac',
  '/grand-prix/darts-stage.js': 'fb34fbd336c270a9ecc68afb7e8b71757cb33ef6c9ad4186fd004d559e25ee3d',
  '/grand-prix/index.html': '08881da7b334ba3aee2c046ed8de00b933d335086da05f28dc45a92930919690',
  '/grand-prix/prix.css': '0a694ade44e0ac4582a40dde2d318bdf33a9b34e03a0a4669069120beecf1b0a',
  '/grand-prix/prix.mjs': 'eb665703ce000b30cc9f6cb5fba64ba46a46103a4dbb91eee771add2a8ce1d95',
  '/grand-prix/qr.mjs': '1afcb14838aa6bdcefa088c5a5ffbc0d81eb863aff664ee0b541de1d19bfb9b2',
  '/grand-prix/race.css': '7284b44d988668df34dbc3a39a43a56dd7c132da39f0a35644fa77c2fd0799e4',
  '/grand-prix/race.html': '6950bc47de7af3ffaee011a02ce96e50e3d9327af9fa7408ebf944abfb81c490',
  '/grand-prix/race.mjs': 'f8fb24843992853dd861174724019fb0ad1a9896c5df3238076fb0b26b510e66',
  '/grand-prix/replay.mjs': '5e40ca53fc92142f39046bd24b818eb0b47fedbc3887c85c115347243fc6bc4b',
  '/grand-prix/room-protocol.mjs': '51e1889c50d7e828a6ff7f3f18d59baa1d8e2e630e1195ed34714d0f48088371',
  '/grand-prix/room.mjs': '8d0cfba8725724ecb250270d181c409337b704d2acaeb080181b25d9ac18f67c',
  '/grand-prix/rules.mjs': '3ce74dc31f71e417b2ea2de311b8d9330ff072ed473e136908401f1a1ec1e840',
  '/grand-prix/share.mjs': '3127c0b16a683c7cc4dc5f49843148d6745ceef42d1078c6ce483cbf24d766db',
  '/asobi-raster.js': '11ee1fd441b37d5acda8dc5773e3df36e901db4b783269f80fd5fe402f09c8c3',
  '/billiards/vendor/three.core.min.js': '295a28f4a9786dd24a2a357a4ce90921eb041127e53a508335b9a0556c1e0875',
  '/billiards/vendor/three.module.min.js': '979c1ae4b0579c9901eacf797602c0b46df129d87102c6443d14be4a1f790b70'
};

function check(path,source,expected){
  if(source==null||createHash('sha256').update(source).digest('hex')!==expected)
    throw Error('Grand Prix input changed: '+path);
}
// Accept raw text or bytes, or the [Content-Type, gzip-base64] form from
// the original authenticated preview. Do not silently replace newer work.
export function verifyPrevious(files){
  for(const [path,hash] of Object.entries(prior)){
    const file=files instanceof Map?files.get(path):files[path];
    const raw=Array.isArray(file)?gunzipSync(Buffer.from(file[1],'base64')):file;
    check(path,raw,hash);
  }
  return true;
}
export function verifySports(){
  const result={};
  for(const [path,hash] of Object.entries({...roots,...copies})){
    const bytes=readFileSync(new URL('..'+path,import.meta.url));
    check(path,bytes,hash);
    if(Object.hasOwn(copies,path))result[path]=bytes;
  }
  return result;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const input=process.argv[2];
  if(input){
    const raw=readFileSync(input,'utf8');
    verifyPrevious(JSON.parse(raw.trimStart().startsWith('{')?raw:raw.split('\n')[1].slice(12,-1)));
  }
  const next=verifySports();
  const total=Object.values(next).reduce((n,b)=>n+b.length,0);
  const gzip=Object.values(next).reduce((n,b)=>n+gzipSync(b,{level:9}).length,0);
  console.log({verified:Object.keys(roots).length,added:Object.keys(next).length,total,gzip,
    previous:input?Object.keys(prior).length:0});
}
