// A turned brass cup, wooden plinth and bent handles. All dimensions are
// in the same world units as the batter. Only shown for an actual first.
export function trophy(T,scene){
  const mount=new T.Group();
  scene.add(mount);
  mount.position.set(.735,.008,.047);
  mount.rotation.y=-.22;
  const oak=new T.MeshPhongMaterial({color:'#50232c',shininess:9});
  const gold=new T.MeshPhongMaterial({color:'#f5ac31',specular:'#fff2ab',shininess:22,side:T.DoubleSide});
  const rim=new T.MeshPhongMaterial({color:'#ffd167',specular:'#fff7d5',shininess:31});
  const ink=new T.MeshPhongMaterial({color:'#16496c',shininess:4});
  const silk=new T.MeshPhongMaterial({color:'#dc3546',shininess:28});
  function add(shape,material,x,y,z){
    const mesh=new T.Mesh(shape,material);mesh.position.set(x,y,z);mesh.castShadow=true;
    mount.add(mesh);return mesh;
  }
  add(new T.CylinderGeometry(.337,.376,.089,8),oak,0,.045,0);
  add(new T.CylinderGeometry(.291,.326,.267,8),oak,0,.21,0);
  add(new T.BoxGeometry(.283,.135,.016),rim,0,.196,.303);
  add(new T.BoxGeometry(.248,.101,.021),ink,0,.196,.308);
  const lathe=[
    [.017,.34],[.28,.34],[.288,.365],[.26,.39],[.185,.413],
    [.116,.478],[.102,.512],[.088,.562],[.087,.629],[.115,.657],
    [.136,.688],[.128,.708],[.103,.733],[.155,.765],[.21,.799],
    [.261,.851],[.297,.924],[.321,1.029],[.329,1.186],[.34,1.232],
    [.367,1.253],[.362,1.284],[.321,1.278],[.303,1.194],[.279,.967],
    [.216,.898],[.16,.862],[.08,.842],[.001,.835]
  ];
  add(new T.LatheGeometry(lathe.map(([x,y])=>new T.Vector2(x,y)),44),gold,0,0,0);
  for(const [d,y] of [[.292,.359],[.116,.679],[.322,1.031],[.357,1.276]]){
    add(new T.TorusGeometry(d,.018,7,41),rim,0,y,0).rotation.x=Math.PI/2;
  }
  for(const side of [-1,1]){
    const pts=[[.307,1.174],[.449,1.244],[.54,1.199],[.51,1.047],[.366,.916],[.25,.855]];
    const curve=new T.CatmullRomCurve3(pts.map(([x,y])=>new T.Vector3(x*side,y,0)));
    add(new T.TubeGeometry(curve,24,.027,9),rim,0,0,0);
    add(new T.BoxGeometry(.063,.422,.032),side<0?ink:silk,side*.542,.99,.043).rotation.z=side*.27;
    add(new T.BoxGeometry(.061,.354,.031),side>0?ink:silk,side*.481,1,.066).rotation.z=side*.044;
  }
  for(const [z,y,r] of [[.341,1.059,.139],[.332,.196,.053]]){
    const outline=new T.Shape();
    for(let k=0;k<=10;k++){
      const t=k*Math.PI/5,d=k%2?r*.46:r;
      const fn=k?'lineTo':'moveTo';outline[fn](Math.sin(t)*d,Math.cos(t)*d);
    }
    add(new T.ExtrudeGeometry(outline,{depth:.008,bevelThickness:.004,bevelSize:.004,bevelSegments:1}),rim,0,y,z);
  }
  return mount;
}
