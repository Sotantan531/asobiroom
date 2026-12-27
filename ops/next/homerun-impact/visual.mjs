export function visual(edit){
  const js=(f)=>(a,b)=>edit('homerun/'+f+'.js',a,b);
  const club=js('club'),kits=js('kits'),gallery=js('gallery'),park=js('park');
  const soft=js('software'),audio=js('organ');
  kits('export function uniformKit',`import {dressFace} from '../next/homerun-impact/flood.js';
export function uniformKit`);
  kits('    head.mesh(g, cloth);','    dressFace(head,round);\n    head.mesh(g, cloth);');
  kits('[-0.065, 0.078, 0.075],',`[-0.074, 0.113, 0.106],
          [-0.004, 0.08, 0.081],`);
  kits('          [0.062, 0.079, 0.078],','          [0.062, 0.071, 0.073],');
  kits('    b.add(shape(trunk, 24), top);',`    b.add(shape(trunk, 24), top);
    // Double piping and the folded inner collar.
    for(const side of [-1,1]) {
      b.tube(hitter?0x39669b:0xd4d1c4,
        [[side*.208,.227,.016],[side*.218,.343,.024],[side*.24,.442,.032],[side*.22,.545,.073]],
        .004,5,8);
      b.tube(hitter?0xe7a745:0xb34433,
        [[side*.092,.649,-.035],[side*.101,.645,.046],[side*.084,.631,.084],[side*.045,.594,.119]],
        .0047,5,8);
    }`);
  // Match both the local axes and the 14/24-sided tailoring of each
  // garment. Circular overlays used to cut sawteeth across the cuffs.
  kits(`[0.598, 0.11, 0.106],
        [0.641, 0.118, 0.113],
        [0.663, 0.093, 0.095],
        [0.667, 0.074, 0.075],
      ]),`,`[0.624,0.162,0.113],
        [0.634,0.149,0.115],
        [0.645,0.128,0.111],
        [0.665,0.095,0.093],
        [0.669,0.083,0.082],
      ],24),`);
  kits('new T.CylinderGeometry(0.08, 0.079, 0.105, 14)', 'shape([[-.053,.0789,.0789],[.053,.081,.082]],14)');
  kits('new T.CylinderGeometry(0.074, 0.073, 0.036, 14)', 'shape([[-.018,.0727,.0727],[.018,.0753,.0753]],14)');
  kits('new T.CylinderGeometry(0.052, 0.05, 0.16, 14)', 'shape([[-.08,.042,.042],[-.052,.046,.046],[.08,.052,.052]],14)');
  kits('new T.CylinderGeometry(0.076, 0.073, 0.037, 14)', 'shape([[-.0185,.075,.076],[.0185,.077,.079]],14)');
  kits(`[-0.114, 0.206, 0.159],
        [-0.087, 0.207, 0.209],
        [0, 0.206, 0.229],
        [0.087, 0.207, 0.209],
        [0.114, 0.206, 0.159],`,`[-.117,.211,.159],[-.108,.210,.183],[-.090,.209,.211],
        [-.045,.208,.227],[0,.208,.232],[.045,.208,.227],
        [.090,.209,.211],[.108,.210,.183],[.117,.211,.159],`);
  kits('function defense(scene, positions) {','function defense(scene, positions, runner=false) {');
  kits('shape(trunk, 10), cream','shape(trunk, 10), runner ? blue : cream');
  kits('    body.box(blue, [0, 1.611,',`    if(runner){
      body.box(blue,[.117,1.554,0],[.052,.135,.187]);
      body.box(0xf6c057,[0,1.18,.168],[.116,.038,.025]);
      body.box(0xf6c057,[0,1.18,-.168],[.116,.038,.025]);
    }
    body.box(blue, [0, 1.611,`);
  kits('0.34, 9), cream','0.34, 9), runner?blue:cream');
  kits('      gloves = section(glove, count);',`      gloves = section(glove, count);
    if(runner)gloves.visible=false;`);
  club('  function shadows(hitter) {',`  let runners;
  function shadows(hitter) {`);
  club('    put(pitcher.position.x, 0.265,',`    if(runners?.group?.visible){
      for(const g of runners.team.players)if(g.position.y>-.1)
        put(g.position.x+.1,.048,g.position.z+.12,.83,1.23,.62);
    }
    put(pitcher.position.x, 0.265,`);
  club('    landingMarker,','    landingMarker,\n    watchBases(group){runners=group},');
  club('    head.rotation.set(0.027, Math.PI - yaw + hand * 0.11 * turn, 0);',`    const sight=portrait ? 0 : -Math.atan2(spot.x-x,4.65)*(.56+.44*strike);
    head.rotation.set(0.027+(1.08-spot.y)*.27*strike, Math.PI-yaw+hand*.11*turn+sight, -hand*.033*load);`);
  club('-hand * (i === 0 ? 0.25 : 0.1), -0.194 - 0.118 * i, i === 0 ? 0.4 : -0.049',
    'hand * (i === 0 ? -0.25 : 0.276), -0.204 - 0.081 * i, i === 0 ? 0.4 : -0.049');
  park('export function openPark(T, scene, renderer, skyLight, sun, id, practice) {',`import {skyColor} from '../next/homerun-impact/flood.js';
import {backstop,seesBack} from '../next/homerun-impact/grandstand.js';
export function openPark(T, scene, renderer, skyLight, sun, id, practice, night = null) {`);
  park('  const G = stadiumGroup;','  const G = stadiumGroup;\n  G.userData.air = night;');
  park('  const decor = addBallparkDetails', '  let behind;\n  const decor = addBallparkDetails');
  park('      decor.update(camera, age);','      if(!behind&&seesBack(camera))behind=backstop(T,G,v);\n      if(behind)behind.visible=seesBack(camera);\n      decor.update(camera, age);');
  park('    group: G,',`    group: G,
    lamps: night ? skyColor(T,G,skyLight,sun,scene,id,dim,rows) : null,`);
  gallery("      for (const edge of [0.31, 0.63])", "      for (const edge of (G.userData.air?[.179,.31,.63]:[.31,.63]))");
  gallery('function atmosphere(T, G, bay)',`import {pennants} from '../next/homerun-impact/flood.js';
function atmosphere(T, G, bay)`);
  gallery('uniforms: { noiseTex:', 'uniforms: { night: { value: G.userData.air ? 1 : 0 }, noiseTex:');
  gallery('uniform float sunset;', 'uniform float sunset;\n      uniform float night;');
  gallery('        gl_FragColor=vec4(sky,1.);',`        if(night>.5){
          vec3 horizon=mix(vec3(.16,.31,.52),vec3(.62,.30,.46),sunset);
          sky=mix(horizon,vec3(.016,.049,.15),pow(ch,.87));
          float cloudCover=smoothstep(cutoff,cutoff+.12,cloud)*smoothstep(.15,.28,ch);
          sky=mix(sky,vec3(.23,.29,.46),cloudCover*.39);
          vec3 grid=d*167.;
          float star=fract(sin(dot(floor(grid),vec3(39.3,85.4,28.7)))*6132.46);
          sky+=smoothstep(.992,.998,star)*(1.-smoothstep(.08,.42,length(fract(grid)-.5)))*.64*ch*(1.-cloudCover);
        }
        gl_FragColor=vec4(sky,1.);`);
  gallery('  flags.mesh(G, new T.MeshLambertMaterial({ side: T.DoubleSide }));',`  const fabric=new T.MeshLambertMaterial({ side: T.DoubleSide });
  flags.mesh(G, fabric);
  const beat=pennants(fabric,G.userData.air);`);
  gallery('      if (sky) sky.position.copy(camera.position);',`      if(beat)beat.value=document.documentElement.dataset.gentle==='true'?0:performance.now()*.006;
      if (sky) sky.position.copy(camera.position);`);
  gallery('        float tick=surge-abs(instanceMatrix[3].x)*.008;',`        float tick=surge-abs(instanceMatrix[3].x)*.008;
        if(tick>0. && tick<3.) {
          float lean=.055*sin(9.*tick+instanceMatrix[3].x*3.)*sin(1.047*tick);
          transformed.x+=lean*smoothstep(.45,1.,position.y);
        }`);
  gallery('  audience.fillRect(11, 2, 26, 9);',`  audience.fillRect(11, 2, 26, 9);
  audience.fillRect(7,9,31,3);
  audience.fillRect(17,14,3,3);
  audience.fillRect(28,14,3,3);
  for(const x of [4,37]){
    audience.fillStyle='#fcf4da';
    audience.fillRect(x,33,7,9);
    audience.fillStyle='#edb895';
    audience.fillRect(x,42,7,12);
  }
  audience.fillStyle='#172942';`);
  gallery('hrs = 0, score = 0, headline', 'hrs = 0, score = 0, headline, stat, club');
  gallery("c.fillText('★   A S O B I R O O M   ★', 384, 69);","c.fillText(club || '★   A S O B I R O O M   ★', 384, 69, 720);");
  gallery("c.fillText('BALL ' +", "c.fillText(stat || 'BALL ' +");
  soft('  const sunset = uniforms.sunset.value;', '  const sunset = uniforms.sunset.value, night = uniforms.night.value;');
  soft('  const key = source.material.uniforms.sunset.value;', '  const key = source.material.uniforms.sunset.value+source.material.uniforms.night.value*2;');
  soft('  const high = sunset ?', '  const high = night?[.016,.049,.15]:sunset ?');
  soft('  const low = sunset ?', '  const low = night?(sunset?[.62,.30,.46]:[.16,.31,.52]):sunset ?');
  soft('  const edge = sunset ?', '  const edge = night?[.23,.29,.46]:sunset ?');
  soft('    const shine = 0.43 *', '    const shine = night?0:0.43 *');
  soft(' * (0.92 - ch * 0.18)', ' * (night?.39:0.92 - ch * 0.18)');
  soft("        park.id === 'bay'", "        park.lamps ? {x:-.48,y:.72,z:.50,ambient:.68,strength:.85} : park.id === 'bay'");
  audio("      case 'wall':",`      case 'stands': {
        const p=Math.max(.17,Math.min(.82,power));
        noise(at,1100,.15,.43*p,.72,.002,pan,340);
        noise(at+.024,2350,.049,.28*p,.78,.001,pan);
        for(let j=0;j<4;j++)noise(at+.055+.039*j,568+360*j,.91,.27*p,.55,.04,pan+(j-1.5)*.16,739);
        return;
      }
      case 'wall':`);
}
