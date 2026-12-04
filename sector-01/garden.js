// Original moonlit garden: fixed varied hedge lengths, refined pockets and offset screens.
// All props and trap spans have verified collision footprints.
const mapScale=1.1,baseDepth=41.08,gardenSize=46*mapScale,gardenDepth=baseDepth*mapScale;
const scalePoint=([x,z])=>[x*mapScale,z*mapScale];
const originalHedges=[[1.88,4.720338,4.035051,5.071124],[4.974323,4.779242,10.706385,5.012219],[4.92667,1.88,5.254955,5.059873],[8.467956,3.047544,8.789009,5.056257],[9.980006,3.367439,10.35926,5.085357],[12.249054,0.6799,12.550946,4.05079],[12.242369,4.738099,12.557631,7.443413],[12.28196,8.788054,12.51804,10.71804],[12.257517,15.657517,12.542483,16.603748],[12.217453,20.252125,12.582547,24.860525],[12.215139,25.79682,12.584861,26.561316],[12.210269,28.013111,12.589731,34.107669],[12.272157,36.644511,12.527843,39.52],[3.70652,4.742592,4.012796,5.548856],[3.729764,6.448939,3.989552,7.269178],[3.723794,7.00342,7.728188,7.275147],[8.99427,7.015107,12.524177,7.26346],[5.469835,4.76801,5.725277,5.490833],[5.474654,6.597075,5.720457,7.262185],[1.88,8.748463,7.719417,9.063725],[9.228558,8.739222,12.566872,9.072966],[9.48002,7.018935,9.720717,7.625595],[4.412318,8.773561,4.677384,10.026322],[4.387555,10.731283,4.702146,14.068237],[3.882467,13.785544,4.670247,14.036338],[7.423669,13.772825,8.176632,14.049057],[9.269184,13.784696,10.598282,14.037186],[11.792925,13.742536,12.568405,14.079346],[7.417745,8.762053,7.705826,14.054982],[9.223233,8.733897,9.567626,14.083138],[3.874171,13.777248,4.141556,15.933692],[3.840801,15.632937,4.454764,15.967063],[5.45039,15.63937,6.564644,15.96063],[7.369404,15.610698,8.227818,15.989302],[9.412138,15.639412,10.172976,15.960588],[10.810371,15.662664,12.537336,15.937336],[6.28711,13.794036,6.520919,15.916905],[7.87926,13.751685,8.197771,15.959256],[9.849524,13.748077,10.175252,15.962864],[0.6799,17.378585,2.918812,17.628017],[2.620594,17.039479,2.967599,19.767509],[2.650738,21.389801,2.937455,22.17268],[2.607495,23.186146,2.980698,24.775813],[2.659854,26.074982,2.928339,28.534242],[1.88,21.357985,2.969271,21.708334],[1.88,28.261922,3.068264,28.538078],[4.973314,28.219863,5.791157,28.580137],[8.784512,28.268959,9.703766,28.531041],[4.146034,15.658333,4.429369,20.114162],[4.146665,21.888286,4.428738,25.442221],[4.106244,26.166852,4.469159,28.581457],[2.660812,19.460721,4.420986,19.727291],[2.631518,24.321299,4.45028,24.646456],[5.450979,15.639959,5.771061,16.406936],[5.422486,20.859951,5.799554,26.380448],[5.456252,27.072628,5.765788,28.554768],[4.1458,19.830593,5.752922,20.114397],[7.382908,17.856267,7.734505,22.02627],[7.392347,23.004913,7.725067,26.078821],[5.438165,24.954507,7.731562,25.300218],[7.427668,18.593338,9.703764,18.855416],[9.383917,17.326326,9.761534,18.913185],[9.401352,20.96049,9.7441,23.964083],[9.429772,24.96306,9.715679,28.542953],[7.394689,23.105629,8.147369,23.433664],[8.979802,23.119543,9.722829,23.41975],[7.372477,25.72623,9.758956,26.098691],[9.411972,17.35438,11.108461,17.675888],[10.807374,15.659666,11.088041,17.655468],[10.804952,18.229861,11.090463,22.893857],[10.8015,24.092059,11.093915,28.546208],[9.452099,21.011237,11.068334,21.252491],[2.765833,30.558961,9.632572,30.887666],[10.837406,30.600567,12.522746,30.84606],[8.737929,29.661197,9.093176,30.900937],[2.55,32.018483,2.670854,32.370574],[3.699473,32.027215,4.593684,32.361841],[5.696453,32.016081,10.47159,32.372975],[11.658928,32.006807,12.587721,32.382249],[6.147029,30.579208,6.43524,32.338633],[4.25933,32.027487,4.593413,34.08498],[4.056083,33.775832,6.718028,34.060045],[7.720177,33.729395,11.247449,34.106483],[1.88,36.626705,4.958138,36.918003],[5.896652,36.598663,11.191291,36.946045],[5.905716,33.753311,6.23497,34.545227],[5.909411,35.324947,6.231275,36.933286],[10.441844,33.732546,10.81263,36.957747],[1.88,38.269627,3.552024,38.568959],[4.654426,38.26123,5.719333,38.577357],[6.311178,38.256567,7.208154,38.58202],[8.251963,38.283619,9.993165,38.554968],[11.526295,38.261465,12.557828,38.577121],[9.549481,36.630799,9.832591,38.560848],[5.405636,38.263659,5.716904,39.52],[8.46616,38.265038,8.774671,39.52],[13.769742,3.144839,14.041154,5.887458],[13.77967,7.160004,14.031226,8.696717],[13.786552,9.853694,14.024344,10.718896],[12.256457,7.142239,14.048991,7.429324],[12.215437,10.415437,14.090011,10.784563],[15.109336,10.450104,17.419646,10.749896],[18.136447,10.454449,20.641061,10.745551],[21.384015,10.42726,26.97274,10.77274],[13.767744,4.844836,15.464848,5.120244],[15.202902,1.88,15.451386,6.030549],[15.201722,7.572964,15.452566,8.609965],[17.092776,1.88,17.446723,3.685077],[17.109371,7.553827,17.430128,9.311884],[15.144548,5.723711,15.975516,6.088903],[16.766064,5.728848,17.447209,6.083767],[15.212051,8.222086,17.384843,8.452273],[18.622109,2.780693,18.981144,7.893723],[18.670513,8.461785,18.93274,10.731113],[20.35657,1.88,20.63445,2.848299],[20.340011,6.130957,20.65101,8.748398],[18.669745,6.154575,20.627392,6.418338],[22.240328,1.88,22.474936,5.132484],[22.205329,7.542073,22.509935,9.186428],[22.17024,10.057008,22.545024,10.787392],[20.335278,4.854949,22.517864,5.175412],[22.2285,2.998213,23.800624,3.256477],[23.518646,2.974499,23.824339,3.660729],[23.485965,4.574169,23.857019,5.913149],[23.548462,7.571346,23.794523,10.723031],[25.367791,1.88,25.612952,2.91676],[25.302464,4.483588,25.67828,8.559099],[23.508487,5.564617,25.653377,5.890627],[23.4902,7.73903,24.155687,8.101615],[26.624425,1.88,26.975575,5.192245],[26.628945,5.942679,26.971055,8.174923],[26.61089,9.307674,26.98911,16.838961],[26.611286,21.655891,26.988714,24.757898],[26.643052,26.293337,26.956948,27.560854],[26.644725,28.578644,26.955275,34.475028],[26.662482,37.070758,26.937518,38.123519],[25.310428,6.420822,26.979944,6.78071],[13.701207,10.457932,13.985343,11.078329],[13.720084,12.576072,13.966466,13.830876],[12.238138,13.545823,20.077934,13.869548],[19.771639,13.5281,21.959147,13.88727],[23.010636,13.584796,25.441295,13.830574],[15.075916,10.416684,15.442547,13.891001],[18.137721,10.455724,18.426274,11.273759],[18.141378,12.69721,18.422617,13.848305],[19.789039,12.279675,20.043103,13.834717],[24.673442,10.452937,24.967568,13.854748],[15.43199,15.453089,15.69905,16.594795],[12.222128,16.283393,14.021006,16.639136],[15.380393,16.276137,20.103172,16.646392],[19.788663,13.545124,20.113784,14.285601],[19.767012,15.8855,20.135435,16.645476],[21.449194,13.589375,21.685814,14.512389],[21.413819,15.76583,21.721189,16.61495],[25.201366,13.590645,25.435445,16.578304],[12.235652,17.872757,17.890437,18.201453],[19.127209,17.85524,20.05,18.218969],[26.05,17.85524,26.981865,18.218969],[14.081967,21.694327,15.629712,21.994883],[16.646379,21.68199,20.05,22.00722],[16.997319,17.921032,17.229464,19.123877],[16.938289,19.923837,17.288494,22.019707],[14.359835,21.662688,14.723668,24.681917],[13.681297,24.349727,15.555772,24.650273],[16.753972,24.357264,18.936892,24.642736],[20.793466,24.376813,25.152866,24.623187],[17.406837,21.656337,17.783373,22.591595],[17.43502,23.384077,17.75519,24.660085],[20.726367,23.840769,21.017126,24.645379],[24.878446,23.716622,25.180911,24.651233],[13.682954,25.833066,13.980185,28.351457],[13.708745,30.62487,13.954395,31.458419],[13.648382,32.923668,14.014757,35.055142],[13.688547,38.16254,13.974593,39.52],[12.267003,32.973858,13.964566,33.239852],[15.260258,24.354759,15.55074,31.585339],[15.250594,33.007921,15.560404,35.133895],[15.215959,36.359384,15.595039,39.52],[13.695829,33.076591,15.54124,33.348073],[16.750007,24.353299,17.04341,31.5868],[16.759767,33.025884,17.03365,34.967046],[16.720815,36.440378,17.072603,37.753227],[16.7234,38.424003,17.070018,39.52],[15.234908,32.992234,17.0673,33.333417],[18.621432,24.327276,18.96688,26.589572],[18.657068,28.025692,18.931244,34.797487],[18.611331,36.406641,18.976981,37.044233],[18.672354,38.475511,18.915957,39.52],[16.740737,34.504427,18.950128,34.816371],[16.745082,36.709781,18.945783,37.013035],[18.030566,38.426195,18.965274,38.76843],[18.619059,26.241751,19.233625,26.591945],[20.730087,24.313434,21.10322,28.373474],[20.796851,29.959504,21.036456,30.763957],[20.790864,31.408477,21.042442,37.631137],[20.737145,38.698403,21.096161,38.85],[18.669945,30.519943,21.040864,30.768366],[18.641582,36.436892,21.069227,36.742039],[22.532836,24.342902,22.847032,36.402998],[22.537969,37.18207,22.841899,38.24306],[20.747507,29.91016,22.85908,30.248453],[20.737471,37.154853,22.869116,37.513216],[24.736103,26.119356,25.042344,28.344596],[24.734277,29.436192,25.04417,30.031723],[24.769266,31.308141,25.009181,32.908491],[24.760142,36.116818,25.018305,40.7201],[22.567821,37.968982,23.350928,38.213207],[24.342882,37.91446,25.065858,38.267729],[24.714009,26.27507,26.975215,26.6255],[24.755672,32.140515,26.933551,32.407618],[31.423376,2.603067,31.798613,3.432208],[31.156662,3.095209,31.760374,3.393968],[34.156731,1.88,34.409741,3.371094],[37.371555,1.88,37.628445,3.373034],[37.378042,4.004176,37.621958,6.556406],[37.320477,11.168116,37.679523,12.379523],[37.334887,13.734149,37.665113,15.467615],[37.380653,16.152842,37.619347,16.769198],[37.368524,17.968524,37.631476,20.761169],[37.350411,21.641159,37.649589,24.109771],[37.326414,26.726414,37.673586,28.445347],[37.382808,30.170594,37.617192,39.52],[29.712919,3.075814,30.050469,6.282509],[26.613863,5.927596,30.067831,6.299871],[30.69217,5.930719,31.489057,6.296749],[32.310384,5.989998,36.011203,6.23747],[36.982125,5.949329,37.664405,6.278139],[31.145358,3.083905,31.466726,4.697803],[31.177768,5.600782,31.434315,6.242007],[34.223625,3.085749,34.541305,6.272574],[26.630557,7.834425,28.467567,8.173311],[30.74297,7.871653,32.566336,8.136083],[35.183765,7.888608,37.61526,8.119128],[34.119633,7.18342,34.369097,8.128599],[29.852895,7.877442,30.105748,9.62321],[29.226895,9.353948,30.122157,9.63962],[31.085482,9.343769,32.347363,9.649799],[33.137525,9.312922,36.390026,9.680647],[35.170102,7.874946,35.427947,9.625706],[29.232551,9.359605,29.506909,11.484818],[28.604765,11.224757,29.553961,11.470521],[30.639594,11.175099,31.947798,11.52018],[33.056336,11.21364,37.633999,11.481638],[31.066533,9.324819,31.410462,11.519604],[34.385377,9.374274,34.630398,10.169488],[26.610592,13.709854,28.917056,14.08867],[29.510024,13.750599,32.78372,14.047925],[33.990843,13.716215,35.761673,14.082309],[36.996415,13.784185,37.615077,14.014339],[31.259425,11.171281,31.612142,14.075621],[34.643769,11.201085,34.936877,14.045816],[26.610271,15.112773,29.848416,15.492231],[31.116274,15.161737,37.640765,15.443268],[26.640027,16.489877,27.534776,16.809824],[28.67715,16.470466,30.230681,16.829235],[31.089333,16.482144,31.889126,16.817557],[33.110494,16.470946,37.678905,16.828755],[28.538386,17.955209,32.280362,18.244791],[33.173867,17.916675,34.735823,18.283325],[31.532661,16.461092,31.910177,18.288758],[26.662355,19.614113,28.820822,19.889403],[28.534961,17.951784,28.831393,19.899974],[28.557475,24.443483,28.808878,25.438965],[28.522584,26.612939,28.843769,27.404708],[28.539117,28.270245,28.827237,29.717385],[28.526034,30.888051,28.840319,31.857142],[26.667449,22.912547,28.815728,23.177649],[27.780949,24.447787,28.804574,24.690581],[26.648253,27.004367,28.834924,27.307861],[30.082351,21.872569,30.86303,22.116001],[30.555186,17.913872,30.927442,18.771821],[30.567139,19.862866,30.91549,25.698306],[30.578715,26.610932,30.903913,31.862599],[28.51861,26.608964,30.905881,26.938099],[30.058654,31.571664,30.86965,31.828336],[31.951759,31.516188,33.24507,31.883812],[31.996585,17.961014,32.274557,20.432017],[31.982199,23.36351,32.288943,27.31633],[31.964399,28.200753,32.306743,29.411751],[30.590171,22.038413,32.286714,22.340699],[34.385852,17.933354,34.719144,20.39467],[34.400636,21.800413,34.70436,23.668743],[34.433808,25.246055,34.671187,27.282044],[34.433794,28.52539,34.671201,31.818703],[32.002456,26.784134,34.685613,27.050364],[31.996227,28.504749,34.691842,28.783438],[36.030131,19.363777,36.296655,20.361286],[36.042696,23.839485,36.28409,25.485442],[36.021241,27.021202,36.305545,30.033094],[35.97839,30.938771,36.348395,31.885003],[34.36679,21.766567,36.3491,22.137983],[34.397302,25.209548,36.318589,25.519941],[36.016735,19.806979,37.646658,20.100295],[36.007186,27.624193,37.656207,27.936607],[30.383424,31.511428,30.760568,33.66935],[26.680983,33.361761,28.224104,33.599795],[29.569375,33.321238,32.894107,33.640319],[35.398694,33.330863,36.07701,33.630694],[32.439549,31.572723,32.694103,33.608056],[35.404249,31.555639,35.69297,33.625139],[30.32998,33.338076,30.615386,34.833617],[26.678513,36.150916,30.59417,36.393889],[34.392089,36.140942,36.058555,36.403863],[34.372245,33.329474,34.674854,36.423707],[35.780082,35.032746,36.074106,36.419414],[26.652344,37.838344,30.21024,38.133657],[31.78528,37.84643,33.490601,38.125571],[34.440417,37.846677,35.656333,38.125324],[35.366018,37.264077,35.668,38.136992],[34.878183,37.818927,35.212329,39.52],[37.336229,3.962362,38.005001,4.289904],[39.200245,2.677374,39.449929,4.692293],[39.149894,9.139308,39.50028,9.777416],[39.158198,11.469866,39.491976,12.366889],[37.374317,6.308766,39.45077,6.560132],[38.83539,9.167613,39.471975,9.461389],[37.347559,12.047559,44.52,12.352441],[40.935379,1.88,41.222174,3.184962],[40.915014,4.403689,41.242539,6.868066],[40.94954,7.887543,41.208013,12.329236],[39.19704,6.576257,41.206824,6.832351],[40.962781,2.925569,42.663672,3.157561],[42.426512,1.88,42.66884,3.162729],[42.419211,4.524806,42.676142,8.145245],[42.418957,9.846456,42.676396,12.328719],[40.93619,4.510686,42.690263,4.795858],[42.373325,7.017822,44.52,7.366525],[42.409101,9.8366,43.010985,10.11375],[39.471978,12.034476,39.803027,14.023289],[37.349712,13.707477,39.78779,14.008052],[40.584087,13.727658,41.633148,13.987871],[42.860608,13.699707,44.52,14.015822],[40.525752,13.669323,40.902634,16.46063],[37.323902,16.09609,39.844665,16.448287],[40.538772,16.096768,43.194087,16.44761],[43.723292,16.132073,43.85,16.412304],[42.882412,13.721511,43.154919,14.927433],[42.846928,15.714109,43.190403,16.443926],[39.518639,18.192081,39.818494,19.32972],[37.376135,19.055927,40.380771,19.303658],[41.42953,19.010278,44.52,19.349307],[43.71429,16.123071,43.85,19.32891],[40.114816,19.037703,40.398995,20.771782],[40.080038,20.452825,44.52,20.80656],[43.517042,19.042164,43.792298,20.767321],[39.21737,20.453427,39.569901,23.981918],[39.225317,23.637334,41.598322,23.97397],[42.564934,23.683506,45.7201,23.927798],[39.644622,23.652013,39.9519,27.053639],[38.957492,26.718373,41.196595,27.081627],[39.023633,30.526392,39.254605,32.086402],[39.023839,33.255847,39.254398,39.52],[37.314725,35.289035,38.09754,35.659584],[39.023207,30.525966,41.13088,30.757789],[40.869358,26.75439,41.160578,27.432864],[40.828849,28.4261,41.201087,30.958034],[40.829253,32.205457,41.200682,34.794859],[40.834417,35.645623,41.195519,36.506899],[38.951347,36.138576,41.20274,36.51412],[42.561104,26.779326,42.802451,29.081435],[42.509717,30.064133,42.853837,30.876441],[42.557191,32.645565,42.806364,37.738842],[42.533452,38.502723,42.830103,39.52],[40.84231,32.955538,42.854435,33.300853],[40.866318,38.502399,42.830427,38.799698],[42.499491,35.479227,44.52,35.8438],[8.35,7.775,8.65,9.225],[22.275,16.85,23.725,17.15],[27.775,21.85,29.225,22.15],[41.775,31.35,43.225,31.65],[19.775,28.85,21.225,29.15],[33.35,6.775,33.65,8.225]],baseWalls=[...originalHedges];
const gardenProps=[{"x":8.019505,"z":20.98376925,"kind":"bench","axis":"z","rect":[7.799505000000001,20.29376925,8.239505000000001,21.673769250000003]},{"x":29.83160905,"z":27.223099,"kind":"bench","axis":"x","rect":[29.14160905,27.003099000000002,30.521609050000002,27.443099]},{"x":35.261877000000005,"z":12.054504300000001,"kind":"plinth","axis":"z","rect":[35.00187700000001,11.794504300000002,35.521877,12.314504300000001]},{"x":17.4035543,"z":34.179427,"kind":"plinth","axis":"x","rect":[17.143554299999998,33.919427,17.6635543,34.439426999999995]},{"x":23.05,"z":20.5,"kind":"fountain","axis":"x","rect":[22.220000000000002,19.67,23.88,21.33]}],propWalls=gardenProps.map(p=>p.rect.map(v=>v*mapScale));
const gateCenter=31.256365,gateLeftX=gateCenter-.645,gateRightX=gateCenter+.645;
const gate={"x":34.38200140695221,"z":44.462},spawn={"x":19.83925679831996,"z":2.7782328860001306};
baseWalls.push([.32,.32,45.98,.68],[.32,40.72,gateLeftX,41.08],[gateRightX,40.72,45.98,41.08],[.32,.32,.68,41.08],[45.72,.32,46.08,41.08]);
const walls=baseWalls.map(rect=>rect.map(v=>v*mapScale));
const hedgeHeight=1.58,outerHeight=2.12;
const collisionWalls=[...walls,...propWalls,[gateLeftX,40.72,gateRightX,41.08].map(v=>v*mapScale)],wallBins=new Map();
for(const rect of collisionWalls){const [a,b,c,d]=rect;for(let x=Math.floor(a);x<=Math.floor(c);x++)for(let z=Math.floor(b);z<=Math.floor(d);z++){const key=z*64+x;if(!wallBins.has(key))wallBins.set(key,[]);wallBins.get(key).push(rect);}}
function fitsAt(x,z,r=.19){if(x-r<=.68*mapScale||x+r>=45.72*mapScale||z-r<=.68*mapScale||z+r>=40.72*mapScale)return false;for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++)for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(const [a,b,c,d] of wallBins.get(j*64+i)||[])if(x+r>=a&&x-r<=c&&z+r>=b&&z-r<=d)return false;return true;}
const free=(x,z)=>fitsAt(x,z,0);
const shardSites=[[3.865259,8.824958],[8.556988,36.361857],[19.629976,39.336994],[27.555,21.67],[36.678438,33.189251],[45.994549,6.968528]];
const hunterSites=[[6.233333,36.208333],[39.554167,13.8875],[26.720833,26.4]];
const detectorSites=[[23.569228,4.248496]];
const trapSites=[{"x":9.310982450000001,"z":11.275000000000007,"halfX":0.83457385,"halfZ":0.46,"axis":"z","width":1.6691477},{"x":11.284448450000001,"z":29.296666666666706,"halfX":0.5972015500000012,"halfZ":0.46,"axis":"z","width":1.1944031000000024},{"x":21.13333333333335,"z":16.58012675,"halfX":0.46,"halfZ":1.323623949999999,"axis":"x","width":2.647247899999998},{"x":30.756666666666703,"z":7.773862800000002,"halfX":0.46,"halfZ":0.8440046999999997,"axis":"x","width":1.6880093999999994},{"x":36.697513050000005,"z":30.55531215,"halfX":0.46,"halfZ":0.7999117500000015,"axis":"x","width":1.599823500000003},{"x":46.06683015000001,"z":37.669999999999995,"halfX":0.7460799500000022,"halfZ":0.46,"axis":"z","width":1.4921599000000043}];
const decoys=[];function nearbyDecoys(cam,angle){return decoys;}
const mat={stone:0,hedge:1,path:2,bark:3,leaf:4,iron:5,light:6,statue:7,dark:8,eye:9,moss:10,bronze:11};
let dest=[],seed=98172;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function tri(a,b,c,m){let u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(let p of [a,b,c])dest.push(...p,...n.map(k=>k/l),m)}
function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m)}
function box(x,y,z,w,h,d,m){let X=x+w,Y=y+h,Z=z+d;quad([x,y,z],[x,Y,z],[X,Y,z],[X,y,z],m);quad([X,y,Z],[X,Y,Z],[x,Y,Z],[x,y,Z],m);quad([x,y,Z],[x,Y,Z],[x,Y,z],[x,y,z],m);quad([X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z],m);quad([x,Y,z],[x,Y,Z],[X,Y,Z],[X,Y,z],m)}
function tube(a,b,r,R,m,k=7){let axis=b.map((v,i)=>v-a[i]),l=Math.hypot(...axis);if(!l)return;axis=axis.map(v=>v/l);let u=Math.abs(axis[1])>.97?[1,0,0]:[axis[2],0,-axis[0]];l=Math.hypot(...u);u=u.map(v=>v/l);let v=[axis[1]*u[2]-axis[2]*u[1],axis[2]*u[0]-axis[0]*u[2],axis[0]*u[1]-axis[1]*u[0]];function at(c,rad,i){let t=2*Math.PI*i/k;return c.map((q,j)=>q+rad*(u[j]*Math.cos(t)+v[j]*Math.sin(t)))}for(let i=0;i<k;i++){quad(at(a,r,i),at(a,r,i+1),at(b,R,i+1),at(b,R,i),m);tri(b,at(b,R,i),at(b,R,i+1),m)}}
function oval(x,y,z,w,h,d,m,k=12,rows=8){function at(i,j){let a=i*2*Math.PI/k,b=Math.PI*j/rows;return [x+w*Math.sin(b)*Math.cos(a),y+h*Math.cos(b),z+d*Math.sin(b)*Math.sin(a)]}for(let j=0;j<rows;j++)for(let i=0;i<k;i++)quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),m)}
function tree(x,z,height){tube([x,0,z],[x+.07,height*.7,z],.19,.075,3);function branch(a,t,len,h,r,n){let b=[a[0]+Math.cos(t)*len,a[1]+h,a[2]+Math.sin(t)*len];tube(a,b,r,r*.48,3,5);if(n){for(let s of [-1,1])branch(b,t+s*(.3+rnd()),len*.62,h*(.4+rnd()*.35),r*.5,n-1)}}for(let i=0;i<6;i++)branch([x,height*(.36+i*.055),z],i*2.4,.65+rnd(),.4+rnd()*.4,.08,2);for(let j=0;j<5;j++){const a=j*2.4,r=.28+rnd()*.75;oval(x+Math.cos(a)*r,height*.72+rnd()*.43,z+Math.sin(a)*r,.55+rnd()*.35,.50+rnd()*.55,.55+rnd()*.28,4,7,4);}}
function lamp(x,z){box(x-.13,0,z-.13,.26,.14,.26,0);tube([x,.12,z],[x,1.5,z],.048,.027,5);box(x-.15,1.46,z-.15,.3,.07,.3,5);box(x-.105,1.53,z-.105,.21,.26,.21,6);for(let a of [-.11,.11])for(let b of [-.11,.11])box(x+a,1.52,z+b,.024,.29,.024,5);tube([x,1.8,z],[x,1.95,z],.21,.012,5,4)}
const lamps=[[20.2,40.4],[22.8,40.4],[14.4,5.5],[16.6,5.5],[8.5,10.5],[22.5,10.5],[6.5,18.6],[24.5,18.6],[17.3,33.7],[19.7,33.7],[32.5,6.5],[5.5,33.5]];
function bench(x,z){
for(let dx of [-.45,.45]){box(x+dx,.01,z-.13,.07,.32,.3,5);box(x+dx,.28,z+.12,.04,.36,.05,5)}
for(let k=0;k<3;k++)box(x-.55,.32,z-.17+k*.12,1.1,.045,.09,3);
for(let y of [.49,.60])box(x-.55,y,z+.14,1.1,.075,.045,3)}
function fountain(){let x=21.5,z=21.5;tube([x,1.17,z],[x,1.31,z],.98,1.05,0,24);tube([x,1.3,z],[x,1.34,z],.91,.91,5,24);tube([x,1.3,z],[x,1.85,z],.26,.13,0,16);tube([x,1.84,z],[x,2,z],.14,.53,0,24);tube([x,2,z],[x,2.29,z],.11,.05,0,12);oval(x,2.33,z,.09,.09,.09,0)}
// Turned limestone urns stand on the corners of the formal court.
function urn(x,z){
 const profile=[[0,.25],[.09,.25],[.12,.16],[.26,.11],[.32,.16],[.42,.25],[.52,.28],[.58,.25],[.60,.29],[.64,.29]];
 for(let i=1;i<profile.length;i++){const [a,r]=profile[i-1],[b,R]=profile[i];tube([x,a,z],[x,b,z],r,R,0,14)}
 tube([x,.64,z],[x,.646,z],.24,.24,8,16);
 for(let j=0;j<9;j++){
   const t=j*2.4,dx=Math.cos(t),dz=Math.sin(t),tip=[x+.2*dx,.79+rnd()*.17,z+.2*dz];
   tube([x,.64,z],tip,.009,.003,3,4);
   oval(tip[0],tip[1],tip[2],.045,.075,.035,1,5,3);
 }
}
function gardenDetails(){
 for(const x of [16.85,26.15])for(const z of [16.85,26.15])urn(x,z);
 // Inlaid paving and a broken rim on the existing central fountain: entirely
 // inside its blocked footprint or flush with the ground. No collision changes.
 // Aged stone paving and engraved edges around the fountain, flush with the walkable surface.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,b=a+.19;const at=(t,r)=>[21.5+Math.cos(t)*r,.004,21.5+Math.sin(t)*r];quad(at(a,1.12),at(b,1.12),at(b,1.62),at(a,1.62),i%3===0?0:2);}
 for(const r of [2.35,3.15])for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+.83)*Math.PI/24;const at=(t,d)=>[21.5+Math.cos(t)*d,.005,21.5+Math.sin(t)*d];quad(at(a,r),at(b,r),at(b,r+.06),at(a,r+.06),11);}
 for(let i=0;i<20;i++){const t=i*Math.PI/10,x=21.5+Math.cos(t)*.96,z=21.5+Math.sin(t)*.96;box(x-.065,1.305,z-.065,.13,.045,.13,i%4===0?8:0);}
 // Engraved radial stonework, flush with the central courtyard.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,r=2.75;const point=(d,s)=>[21.5+Math.cos(a)*d-Math.sin(a)*s,.006,21.5+Math.sin(a)*d+Math.cos(a)*s];quad(point(r-.22,0),point(r,-.035),point(r+.22,0),point(r,.035),11);}
 // Weathered caps on blocked stone beds emphasize safe walkable ground.
 for(let z=2;z<gardenSize-2;z++)for(let x=2;x<gardenSize-2;x++)if(grid[z][x]==='S'&&(x+z)%3===0&&free(x+.5,z-1+.5)){box(x+.31,1.22,z+.10,.38,.065,.12,11);}
 for(const [x,z] of [[11,3],[22,4],[8,15],[31,20],[36,12],[14,35],[3,36],[21,30]]){
   if(free(x,z))continue;
   for(let j=0;j<4;j++){
    let prev=[x+.12+j*.18,1.24,z-.038];
    for(let k=0;k<7;k++){const pt=[prev[0]+(rnd()-.5)*.105,prev[1]-.115,prev[2]-.002];
     tube(prev,pt,.009,.006,3,4);
     const sign=k%2?1:-1;
     quad(pt,[pt[0]+sign*.042,pt[1]+.024,pt[2]-.018],[pt[0]+sign*.094,pt[1]-.018,pt[2]-.026],[pt[0]+sign*.045,pt[1]-.045,pt[2]-.018],1);
     prev=pt;
    }
   }
 }
 for(let i=0;i<2500;i++){
   const x=1+rnd()*(gardenSize-2),z=1+rnd()*(gardenSize-2);
   if(!free(x,z)||[[-1,0],[1,0],[0,-1],[0,1]].every(([a,b])=>free(x+a,z+b)))continue;
   const t=rnd()*6.28,u=Math.cos(t)*.055,v=Math.sin(t)*.055;
   quad([x-u,.008,z-v],[x-v*.38,.02,z+u*.38],[x+u,.009,z+v],[x+v*.38,.012,z-u*.38],3);
 }
}
function grounds(){
 dest=[];seed=912;quad([.32,0,.32],[.32,0,baseDepth],[45.98,0,baseDepth],[45.98,0,.32],2);
 // Dense clipped hedges use the existing narrow collision footprint.
 for(let i=0;i<baseWalls.length;i++){
  const [x,z,X,Z]=baseWalls[i],w=X-x,d=Z-z,edge=i>=originalHedges.length,h=hedgeHeight,alongX=w>d,len=alongX?w:d,thick=alongX?d:w;
  if(edge){ // Short solid masonry sections also render correctly in tile-binned fallback.
   const segments=Math.ceil(len/1.25);for(let j=0;j<segments;j++){const a=j/segments,b=(j+1)/segments,xx=alongX?x+w*a:x,zz=alongX?z:z+d*a,ww=alongX?w*(b-a):w,dd=alongX?d:d*(b-a);box(xx,0,zz,ww,outerHeight,dd,18);box(xx,outerHeight,zz,ww,.075,dd,18);}continue;
  }
  box(x,0,z,w,.07,d,3);box(x,.065,z,w,h-.085,d,1);
  const n=Math.max(1,Math.ceil(len/1.35));
  for(let j=0;j<n;j++){
   const a=j/n,b=(j+1)/n,xx=alongX?x+w*a:x,zz=alongX?z:z+d*a,ww=alongX?w*(b-a):w,dd=alongX?d:d*(b-a);
   box(xx,h-.04,zz,ww,.025+rnd()*.035,dd,1);
  }

 }
 // Restrained stone landmarks, with matching collision footprints.
 for(const p of gardenProps){const [a,b,c,d]=p.rect;
  if(p.kind==='bench'){
   const x=p.x,z=p.z,along=p.axis==='x';box(a,.34,b,c-a,.095,d-b,0);
   for(const t of [-.39,.39]){const xx=x+(along?t:0),zz=z+(along?0:t);box(xx-.11,.02,zz-.11,.22,.33,.22,0);}
  }else if(p.kind==='fountain'){
   // Low square limestone base, inset octagonal basin, water and central finial.
   const x=p.x,z=p.z,R=.83;
   box(a,0,b,c-a,.12,d-b,0);
   box(a,.12,b,c-a,.32,.14,0);box(a,.12,d-.14,c-a,.32,.14,0);
   box(a,.12,b+.14,.14,.32,d-b-.28,0);box(c-.14,.12,b+.14,.14,.32,d-b-.28,0);
   for(const q of [a,c-.16])box(q,.44,b,.16,.075,d-b,0);
   for(const q of [b,d-.16])box(a+.16,.44,q,c-a-.32,.075,.16,0);
   quad([a+.14,.32,b+.14],[a+.14,.32,d-.14],[c-.14,.32,d-.14],[c-.14,.32,b+.14],20);
   tube([x,.14,z],[x,.62,z],.23,.14,0,12);
   tube([x,.60,z],[x,.70,z],.15,.38,0,16);
   tube([x,.70,z],[x,.77,z],.38,.36,0,16);
   tube([x,.76,z],[x,1.01,z],.10,.045,0,12);
   for(let j=0;j<8;j++){const t=j*Math.PI/4;let prev=[x,1.01,z];for(let k=1;k<=8;k++){const u=k/8,r=.58*u,next=[x+Math.cos(t)*r,1.01+.23*Math.sin(Math.PI*u)-.66*u*u,z+Math.sin(t)*r];tube(prev,next,.009,.009,20,4);prev=next;}}
   // Small paved ring defines the court without making it a large open plaza.
   for(let j=0;j<32;j++){const t=j*Math.PI/16,u=(j+1)*Math.PI/16,at=(ang,r)=>[x+Math.cos(ang)*r,.009,z+Math.sin(ang)*r];quad(at(t,1.30),at(u,1.30),at(u,1.44),at(t,1.44),0);}
  }else{box(a,0,b,c-a,.13,d-b,0);box(a+.07,.13,b+.07,c-a-.14,.48,d-b-.14,0);box(a,.61,b,c-a,.10,d-b,0);}
 }
 // Grey masonry gateposts, frame at north boundary.
 for(const x of [gateLeftX-.02,gateRightX+.02]){box(x-.11,0,40.70,.22,2.12,.36,18);box(x-.15,2.12,40.66,.30,.10,.44,18);}
 for(let x=2;x<45;x+=5){tree(x,.20,3.1+rnd());tree(x,41.22,3.1+rnd());}
 for(let z=3;z<40;z+=6){tree(.20,z,3.1+rnd());tree(46.05,z,3.1+rnd());}
 for(let i=0;i<dest.length;i+=7){dest[i]*=mapScale;dest[i+2]*=mapScale;const nx=dest[i+3]/mapScale,ny=dest[i+4],nz=dest[i+5]/mapScale,l=Math.hypot(nx,ny,nz)||1;dest[i+3]=nx/l;dest[i+4]=ny/l;dest[i+5]=nz/l;}
 return dest;
}
function effigy(pose=0,parts=false,expression=0,lod=.75,jumpscare=false){
dest=[];const stone=7,hair=14,stain=15,PI=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
// Smooth per-vertex normals; the legacy renderer consumes the same 7-float layout.
function surface(fn,U,V,m,outward){U=Math.max(5,Math.ceil(U*lod));V=Math.max(3,Math.ceil(V*lod));const points=[],normals=[];for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
 const u=i/U,v=j/V,p=fn(u,v),du=sub(fn(u+.0005,v),fn(u-.0005,v)),dv=sub(fn(u,v+.0005),fn(u,v-.0005));let n=unit(cross(du,dv));const o=outward?.(p,u,v);if(Math.hypot(...n)<.001)n=o&&Math.hypot(...o)>.001?unit(o):[0,1,0];if(o&&n.reduce((a,x,k)=>a+x*o[k],0)<0)n=n.map(x=>-x);points.push(p);normals.push(n);}
 for(let j=0;j<V;j++)for(let i=0;i<U;i++){let a=j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;for(const k of [a,b,d,a,d,c])dest.push(...points[k],...normals[k],m);}
}
function interp(r,t){let v=clamp(t,0,1)*(r.length-1),i=Math.min(r.length-2,Math.floor(v)),u=v-i;return r[i].map((a,k)=>mix(a,r[i+1][k],u))}
function ell(x,y,z,w,h,d,m=stone,U=24,V=16){surface((u,v)=>{let a=u*2*PI,b=clamp(v,0,1)*PI;return [x+w*Math.sin(b)*Math.cos(a),y+h*Math.cos(b),z+d*Math.sin(b)*Math.sin(a)]},U,V,m,p=>[p[0]-x,p[1]-y,p[2]-z]);}
function strand(points,radii,m=stone,U=12,V=14,grooves=0){surface((u,v)=>{const c=interp(points,v),t=unit(sub(interp(points,v+.002),interp(points,v-.002))),a=unit(cross(t,Math.abs(t[1])>.96?[1,0,0]:[0,1,0])),b=cross(t,a),r=interp(radii.map(x=>[x]),v)[0],q=u*2*PI,rr=r*(1+grooves*Math.cos(q*6+v*3));return c.map((x,k)=>x+rr*(a[k]*Math.cos(q)+b[k]*Math.sin(q)))},U,V,m,(p,u,v)=>sub(p,interp(points,v)));}
const robe=[[.018,.355,.245],[.12,.34,.235],[.29,.31,.22],[.52,.27,.196],[.78,.235,.165],[1.02,.205,.148],[1.19,.235,.185],[1.40,.29,.17],[1.52,.13,.115]];
surface((u,v)=>{let t=u*2*PI,[y,w,d]=interp(robe,v);const fold=1+.10*Math.cos(t*13+y*2.1)+.035*Math.sin(t*24-y*5.3),hem=(1-v)**8*(.018+.012*Math.sin(t*19)+.010*Math.cos(t*31));return [w*Math.cos(t)*fold,y+hem,d*Math.sin(t)*fold-.025*Math.sin(v*PI)]},72,48,stone,p=>[p[0],0,p[2]]);
// Layered drapery panels: sculpted folds with uneven, eroded edges, never a pedestal.
for(const side of [-1,1]){
 surface((u,v)=>{let y=1.46-v*1.40,t=mix(.12,1.23,u)*side,w=.25+.10*v,d=.18+.075*v;let ripple=.021*Math.cos(u*PI*8+v*4);return [Math.sin(t)*(w+ripple),y+.024*Math.sin(u*PI*7)*v,-Math.cos(t)*(d+ripple)-.033*Math.sin(v*PI)]},24,30,stone,()=>[0,0,-1]);
}
// Shoulder mantle and diagonal folds, carved into the torso.
for(let j=0;j<4;j++){const points=[];for(let i=0;i<=16;i++){const t=i/16,x=(t-.5)*.52;points.push([x,1.44-j*.069-.13*Math.sin(t*PI)+.025*(t-.5),-.155-.06*Math.sin(t*PI)])}strand(points,[.019,.026,.021],stone,10,20,.09);}
ell(0,1.55,0,.10,.145,.095);
const arms=[
 [[[-.28,1.42,0],[-.35,1.10,-.08],[-.06,1.02,-.22]],[[.28,1.42,0],[.34,1.15,-.11],[.07,1.12,-.24]]],
 [[[-.28,1.42,0],[-.36,1.17,-.13],[-.26,1.27,-.46]],[[.28,1.42,0],[.36,1.17,-.13],[.26,1.27,-.46]]],
 [[[-.28,1.42,0],[-.37,1.08,-.10],[-.36,.74,-.12]],[[.28,1.42,0],[.36,1.21,-.13],[.085,1.43,-.24]]],
 [[[-.28,1.42,0],[-.36,1.20,-.12],[-.36,1.33,-.48]],[[.28,1.42,0],[.36,1.19,-.12],[.11,1.34,-.23]]]
 ][pose%4];
for(let a=0;a<2;a++){const side=a?1:-1,[shoulder,elbow,wrist]=arms[a],mid=elbow.map((v,i)=>mix(v,wrist[i],.46));ell(...shoulder,.125,.13,.12);
 strand([shoulder,elbow,mid],[.122,.101,.081],stone,24,24,.085);strand([elbow,mid,wrist],[.073,.063,.043],stone,20,20);
 // Flared, hanging stone sleeve and carved cuff.
 const sleeveEnd=mid.map((v,i)=>v+(i===1?-.24:0));surface((u,v)=>{const p=interp([shoulder,elbow,mid],v),t=u*2*PI,rr=.128-.037*v+.012*Math.cos(t*9+v*4);return [p[0]+rr*Math.cos(t),p[1]-(.09+.16*v)*Math.max(0,Math.sin(t))*v,p[2]+rr*Math.sin(t)]},32,24,stone,(p,u,v)=>sub(p,interp([shoulder,elbow,mid],v)));
 strand([mid.map((v,i)=>mix(v,wrist[i],.05)),mid.map((v,i)=>mix(v,wrist[i],.17))],[.085,.083],stone,20,4,.07);
 // Palm and articulated tapered fingers. The hand follows the forearm.
 const d=unit(sub(wrist,mid)),across=unit(cross(d,Math.abs(d[1])>.9?[0,0,1]:[0,1,0])),up=unit(cross(across,d));
 const at=(l,w,h)=>wrist.map((v,i)=>v+d[i]*l+across[i]*w+up[i]*h);
 strand([wrist,at(.04,0,0),at(.089,0,0)],[.043,.055,.041],stone,20,12);
 for(let k=0;k<4;k++){let w=(k-1.5)*.023,l=[.077,.094,.089,.069][k],b=at(.078,w,0),kn=at(.11,w*1.07,.008),tip=at(.078+l,w*1.25,-.014-(pose===1?.014:0));strand([b,kn,tip],[.0125,.011,.0075],stone,10,10);ell(...tip,.0075,.0075,.0075,stone,10,6);}
 strand([at(.026,-side*.036,0),at(.060,-side*.062,.011),at(.095,-side*.057,-.005)],[.016,.012,.008],stone,12,10);
}
const bodyEnd=dest.length;
// Open-faced sculpture with hair parted over the temples, no hood.
// Four completely dark-eyed expressions. The mouth is an actual opening in the facial mesh.
const ex=jumpscare?2:expression%4,jawDrop=[0,.012,.104,.026][ex];
const face=[[1.585,.023,.040,-.045],[1.62,.079,.068,-.041],[1.67,.114,.098,-.039],[1.73,.146,.120,-.027],[1.79,.151,.126,-.024],[1.85,.146,.126,-.019],[1.92,.127,.109,-.011],[1.973,.086,.077,-.002],[2.0,.008,.012,0]].map(([y,w,d,z])=>{
 const j=clamp((1.735-y)/.15,0,1);return [y-j*jawDrop,w*(1-.10*j*(ex===2?1:0)),d,z-.022*j*(ex===2?1:0)];});
function skin(u,v,offset=0){let [y,w,d,z]=interp(face,v);const t=u*2*PI,front=Math.max(0,Math.cos(t));const angle=Math.atan2(Math.sin(t),Math.cos(t));
 const gauss=(x,a,b)=>Math.exp(-((x/a)**2+(y-b[0])**2/(b[1]**2)));
 const socket=.035*(gauss(angle-.49,.22,[1.795,.028])+gauss(angle+.49,.22,[1.795,.028]));
 const nose=.039*gauss(angle,.16,[1.747,.038])+.013*gauss(angle,.24,[1.721,.014]);
 const cheek=(ex===1||ex===3?.021:.012)*(gauss(angle-.72,.25,[1.745,.028])+gauss(angle+.72,.25,[1.745,.028]));
 return [w*Math.sin(t)+offset*Math.sin(t),y,z-d*Math.cos(t)+front*(socket-nose-cheek)-offset*Math.cos(t)];}
const yV=y=>{let i=face.findIndex(r=>r[0]>=y);if(i<0)return 1;if(i===0)return 0;return (i-1+(y-face[i-1][0])/(face[i][0]-face[i-1][0]))/(face.length-1)};
const patch=(fn,U,V,m)=>surface(fn,U,V,m,()=>[0,0,-1]);
const eyeOpen=[.023,.025,.032,.022][ex],mouthHalf=[.43,.94,.73,.83][ex],eyeBandLow=1.751,eyeBandHigh=1.841,eyeHalf=.335,eyeBlack=16;
const faceNormal=p=>[p[0],p[1]-1.79,p[2]+.025];
function mouthY(t,lower){const q=clamp(t,-1,1),w=Math.max(0,1-q*q),corner=[.004,.053,.023,.034][ex]*q*q+(ex===3?.018*q:0);
 return 1.668+corner+(lower?-[.005,.019,.112,.027][ex]:[.003,.009,.020,.006][ex])*w;}
// Keep the rear and sides closed, then connect the upper/lower face to the opening.
// Split the face at the eye band. No pale facial triangles exist inside either socket.
const eyeLowV=yV(eyeBandLow),eyeHighV=yV(eyeBandHigh);
surface((u,v)=>skin(mix(mouthHalf,2*PI-mouthHalf,u)/(2*PI),mix(0,eyeLowV,v)),68,36,stone,faceNormal);
for(const lower of [false,true])surface((u,v)=>{const t=2*u-1,edge=yV(mouthY(t,lower));return skin(t*mouthHalf/(2*PI),lower?mix(0,edge,v):mix(edge,eyeLowV,v))},44,24,stone,faceNormal);
surface((u,v)=>skin(u-.5,mix(eyeHighV,1,v)),72,24,stone,faceNormal);
const eyeCenter=.49;
for(const [lo,hi] of [[-PI,-eyeCenter-eyeHalf],[-eyeCenter+eyeHalf,eyeCenter-eyeHalf],[eyeCenter+eyeHalf,PI]]){
 surface((u,v)=>skin(mix(lo,hi,u)/(2*PI),mix(eyeLowV,eyeHighV,v)),Math.max(8,Math.ceil((hi-lo)*13)),12,stone,faceNormal);
}
for(const side of [-1,1]){
 const edgeY=(t,lower)=>1.797+(lower?-1:1)*eyeOpen*Math.sqrt(Math.max(0,1-t*t))+.003*side*t;
 // Precisely adjacent top/bottom stone surfaces meet a fully black concave socket.
 for(const lower of [false,true])surface((u,v)=>{const t=2*u-1,a=(side*eyeCenter+eyeHalf*t)/(2*PI),edge=yV(edgeY(t,lower));return skin(a,lower?mix(eyeLowV,edge,v):mix(edge,eyeHighV,v))},40,12,stone,faceNormal);
 patch((u,v)=>{const t=2*u-1,a=(side*eyeCenter+eyeHalf*t)/(2*PI),y=mix(edgeY(t,true),edgeY(t,false),v),p=skin(a,yV(y),.0008);p[2]+=.012*Math.max(0,1-t*t)*Math.sin(PI*clamp(v,0,1));return p;},40,16,eyeBlack);
}
// Concave mineral-black mouth interior, not a flat decal. Its rear sits inside the skull.
patch((u,v)=>{const t=2*u-1,theta=t*mouthHalf/(2*PI),lo=mouthY(t,true),hi=mouthY(t,false),y=mix(lo,hi,v),p=skin(theta,yV(y),.0015);
 const recess=(ex===2?.073:.034)*Math.max(0,1-t*t)*Math.sin(PI*clamp(v,0,1));p[2]+=Math.min(recess,Math.max(0,-.106-p[2]));return p;},44,22,stain);
for(const lower of [false,true]){
 const lip=[];for(let i=0;i<=24;i++){const t=i/12-1;lip.push(skin(t*mouthHalf/(2*PI),yV(mouthY(t,lower)),.003));}
 strand(lip,lower?[.003,.006,.003]:[.003,.005,.003],stone,10,28);
}
// Broad asymmetrical smile and wide jaw both have carved, dark stone inner ridges.
// No bright teeth or eyeballs: leave the cavity predominantly black.
if(ex===1||ex===2||ex===3){for(const lower of [false,true]){
 const ridge=[];for(let i=0;i<=16;i++){const t=(i/8-1)*.76,lo=mouthY(t,true),hi=mouthY(t,false);
 const y=mix(lo,hi,lower?.15:.83),p=skin(t*mouthHalf/(2*PI),yV(y),-.008);p[2]+=.005;ridge.push(p);}
 strand(ridge,[.003,.005,.003],14,8,18,.18);
}}
for(const side of [-1,1]){
 // Black recessed sockets only, with a carved eyelid edge and uneven rain streaks.
 const brow=[];for(let i=0;i<=10;i++){const u=i/10;brow.push(skin((side*.49+(u-.5)*.59)/(2*PI),yV(1.797+eyeOpen+.016+(ex===2?-.008:ex===3?.010:0)*(u-.5)*side+.004*Math.sin(u*PI)),.005));}strand(brow,[.004,.006,.004],stone,10,14);
 // Each streak starts INSIDE the black socket and follows its curved lower edge.
 // Extra offset compensates for the triangulated skin approximation at low LOD.
 for(let k=0;k<3;k++){const len=[.124,.098,.073][k]+.010*(side===1?1:0),start=side*eyeCenter+(k-1)*.115;
 const streak=(u,v)=>{const t=clamp(v,0,1),w=(.17-.141*t)*(1+.12*Math.sin(t*29+k)),theta=start+side*(.13*t+.024*Math.sin(t*9)*t)+(u-.5)*w;
 const q=clamp((theta-side*eyeCenter)/eyeHalf,-1,1),lower=1.797-eyeOpen*Math.sqrt(Math.max(0,1-q*q))+.003*side*q;
 const floor=mouthY(clamp(theta/mouthHalf,-1,1),false)+.009;
 return skin(theta/(2*PI),yV(Math.max(floor,lower+.012-len*t)),.012);
 };
 patch(streak,12,32,stain);
 // Unlit black root overlaps the socket and the stain: no light-coloured seam.
 patch((u,v)=>streak(u,v*.23),12,10,eyeBlack);
 }
 // Broken stone creases next to the smile pull toward the cheeks.
 if(ex===1||ex===3){const pts=[];for(let i=0;i<=8;i++){const t=i/8,theta=side*(mouthHalf+.15*t);pts.push(skin(theta/(2*PI),yV(mouthY(side,false)+.028*t),.003));}strand(pts,[.004,.003,.0015],stain,7,12);}
}
// Hair cap and long stone tresses. Each ribbon is a curved, grooved 3D surface.
surface((u,v)=>{let t=u*2*PI,b=clamp(v,0,1)*1.50;let width=.161*(1+.025*Math.cos(t*22)),d=.149*(1+.028*Math.cos(t*22));return [width*Math.sin(b)*Math.sin(t),1.845+.174*Math.cos(b),.004+d*Math.sin(b)*Math.cos(t)]},64,22,hair,p=>[p[0],p[1]-1.84,p[2]]);
for(let k=0;k<24;k++){const a=-PI*.69+(k/23)*PI*1.38,side=a<0?-1:1;
 const x=Math.sin(a),z=Math.cos(a),len=.60+.065*Math.sin(k*1.9);
 const points=[[.10*x,1.965+.015*z,.085*z],[.164*x,1.84,.145*z],[.178*x+side*.017,1.65,.135*z],[.19*x+side*.038,1.965-len,.105*z-.017]];
 strand(points,[.025,.031,.027,.014],hair,12,24,.13);
}
for(const side of [-1,1])for(let k=0;k<7;k++){const t=k/6,points=[[side*(.018+.04*t),1.998-.012*t,-.043-.035*t],[side*(.115+.047*t),1.915-.019*t,-.114+.024*t],[side*(.157+.048*t),1.77,-.104+.026*t],[side*(.171+.062*t),1.56,-.125+.03*t],[side*(.187+.059*t),1.32+.07*Math.sin(k*1.4),-.157+.032*t]];strand(points,[.019,.025,.023,.022,.009],hair,12,30,.15);}
// Thin surface mineral trails down the chin and neck; no glowing eyes.
// Only stain the solid chin below the opening, never span its empty center.
for(let k=0;k<3;k++){const t=(k-1)*.21,top=mouthY(t,true)-.012,bottom=face[0][0]+.012;
 if(top>bottom)patch((u,v)=>{const y=mix(top,bottom,v),theta=t*mouthHalf+.035*Math.sin(v*5+k)+(u-.5)*(.065-.042*v);return skin(theta/(2*PI),yV(y),.004)},5,14,stain);}

// Bake a head-only tilt; it is stable while observed. The neck is anchored to the body.
const tilt=jumpscare?0:[-.23,.31,-.39,.14][ex],cs=Math.cos(tilt),sn=Math.sin(tilt),pivot=1.58;
for(let i=bodyEnd;i<dest.length;i+=7){const x=dest[i],y=dest[i+1]-pivot,nx=dest[i+3],ny=dest[i+4];dest[i]=x*cs-y*sn;dest[i+1]=pivot+x*sn+y*cs;dest[i+3]=nx*cs-ny*sn;dest[i+4]=nx*sn+ny*cs;}
return parts?{body:new Float32Array(dest.slice(0,bodyEnd)),head:new Float32Array(dest.slice(bodyEnd))}:dest}
function pillar(on){dest=[];if(on)return dest;const y=.35,r=.15;for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4,A=[Math.cos(a)*r,y,Math.sin(a)*r],B=[Math.cos(b)*r,y,Math.sin(b)*r];tri([0,y+.23,0],A,B,17);tri([0,y-.19,0],B,A,17);}return dest}
const geom={ground:new Float32Array(grounds()),off:new Float32Array(pillar(false)),on:new Float32Array(pillar(true))};
const gateZ=40.9*mapScale,gateHalf=.645*mapScale;
function gateLeaf(sign){dest=[];const x0=Math.min(0,sign*gateHalf),w=gateHalf;
 for(let j=0;j<=6;j++){const x=sign*(.025+j*(w-.05)/6),h=1.72+.18*j/6;box(x-.014,.06,-.021,.028,h,.042,5);tube([x,h+.06,0],[x,h+.17,0],.044,0,5,5);}
 for(const y of [.13,.85,1.45])box(x0,y,-.029,w,.045,.058,5);
 return new Float32Array(dest);}
geom.gateLeft=gateLeaf(1);geom.gateRight=gateLeaf(-1);
dest=[];
function chainLink(cx,cy,cz,angle,alternate){const points=[];for(let j=0;j<=14;j++){const a=j*Math.PI*2/14,u=.073*Math.cos(a),v=.038*Math.sin(a),x=u*Math.cos(angle)-v*Math.sin(angle),y=u*Math.sin(angle)+v*Math.cos(angle);points.push([cx+x,cy+y,cz+(alternate?.033*Math.sin(a):0)]);}for(let j=0;j<14;j++)tube(points[j],points[j+1],.012,.012,19,6);}
for(const slope of [-1,1])for(let i=0;i<=12;i++){const t=i/12;chainLink((t-.5)*gateHalf*1.88,1.03+slope*(t-.5)*.43,-.065,Math.atan2(slope*.43,gateHalf*1.88),i%2===0);}
box(-.085,.84,-.122,.17,.16,.105,19);
for(let i=0;i<12;i++){const a=Math.PI*i/12,b=Math.PI*(i+1)/12;tube([.057*Math.cos(a),1.0+.075*Math.sin(a),-.07],[.057*Math.cos(b),1.0+.075*Math.sin(b),-.07],.016,.016,19,8);}
box(-.012,.893,-.126,.024,.045,.008,8);geom.gateLock=new Float32Array(dest);
function paintGate(items,draw){const locked=items.some(s=>!s.on);draw('gateLeft',gate.x-gateHalf,0,gateZ,locked?0:1.38);draw('gateRight',gate.x+gateHalf,0,gateZ,locked?0:-1.38);if(locked)draw('gateLock',gate.x,0,gateZ);}

for(let pose=0;pose<4;pose++){
  const model=effigy(pose,true,pose);
  geom['pose'+pose]=model.body;
  geom['head'+pose]=model.head;
}
geom.scarehead=effigy(2,true,2,.75,true).head;
geom.statue=new Float32Array(geom.pose0.length+geom.head0.length);geom.statue.set(geom.pose0);geom.statue.set(geom.head0,geom.pose0.length);
dest=[];
box(-.18,.01,-.13,.36,.55,.26,11);
box(-.13,.32,-.14,.26,.16,.29,9);
tube([.11,.55,0],[.11,.87,0],.018,.012,11);
geom.detector=new Float32Array(dest);
// The tallest fingertip fits below the 1.24-unit masonry screens.
const statueScale=.55,statueHeight=2.16*statueScale;
function gardenStatue(mesh){
 const scaled=mesh.slice();
 for(let i=0;i<scaled.length;i+=7)for(let j=0;j<3;j++)scaled[i+j]*=statueScale;
 return scaled;
}
for(let i=0;i<4;i++){const low=effigy(i,true,i,.36);geom['smallpose'+i]=gardenStatue(low.body);geom['smallhead'+i]=gardenStatue(low.head);}
function drawActors(statues,portrait,draw,showDetector=true){
  if(showDetector&&!portrait&&detector.status==='ground')draw('detector',detector.x,0,detector.z,0);
  for(const s of statues){
    if(portrait&&s.expression===undefined){draw('statue',s.x,0,s.z,s.heading);continue}
    draw((portrait?'pose':'smallpose')+s.pose,s.x,0,s.z,s.heading);
    draw(portrait&&s.jumpscare?'scarehead':(portrait?'head':'smallhead')+s.expression,s.x,0,s.z,s.face);
  }
}
geom.decoy=new Float32Array(geom.smallpose0.length+geom.smallhead0.length);geom.decoy.set(geom.smallpose0);geom.decoy.set(geom.smallhead0,geom.smallpose0.length);
for(let i=6;i<geom.decoy.length;i+=7)geom.decoy[i]=geom.decoy[i]===7?12:8;
function trapPlate(spec,warning){
 dest=[];const a=spec.halfX,b=spec.halfZ;
 box(-a,.006,-b,a*2,.023,b*2,5);
 for(let x=-a+.13;x<a-.06;x+=.27)for(let z=-b+.13;z<b-.06;z+=.27)box(x-.065,.03,z-.065,.13,.012,.13,8);
 for(const z of [-b+.015,b-.035])box(-a,.033,z,a*2,.013,.025,warning?13:11);
 for(const x of [-a+.015,a-.035])box(x,.033,-b,.025,.013,b*2,warning?13:11);
 return new Float32Array(dest);
}
for(let i=0;i<trapSites.length;i++){
 const s=trapSites[i];geom['plate'+i]=trapPlate(s,false);geom['warningPlate'+i]=trapPlate(s,true);dest=[];
 for(let x=-s.halfX+.13;x<s.halfX-.06;x+=.27)for(let z=-s.halfZ+.13;z<s.halfZ-.06;z+=.27)tube([x,.035,z],[x,.82,z],.068,.002,7,6);
 geom['needles'+i]=new Float32Array(dest);
}
function paintTraps(camera,time,draw){
 for(const plate of plates){
  if(Math.hypot(plate.x-camera[0],plate.z-camera[2])>12)continue;
  const phase=trapPhase(plate,time),i=plate.index;
  draw((phase.warning||phase.dangerous?'warningPlate':'plate')+i,plate.x,0,plate.z);
  if(phase.height>0)draw('needles'+i,plate.x,(phase.height-1)*.79,plate.z);
 }
}
const vert=`attribute vec3 pos,norm;attribute float material;uniform vec3 cam,origin;uniform vec2 dir,rot;uniform float aspect,tilt;varying vec3 world,normal,local;varying float m,depth;void main(){local=pos;world=vec3(pos.x*rot.y+pos.z*rot.x,pos.y,-pos.x*rot.x+pos.z*rot.y)+origin;normal=vec3(norm.x*rot.y+norm.z*rot.x,norm.y,-norm.x*rot.x+norm.z*rot.y);vec3 d=world-cam;float side=d.x*dir.y-d.z*dir.x;float front=dot(d.xz,dir);float up=d.y*cos(tilt)-front*sin(tilt);float z=front*cos(tilt)+d.y*sin(tilt);gl_Position=vec4(side*1.48/aspect,up*1.48,z*1.0016-.064,z);depth=length(d);m=material;}`;

 // Repeatable, baked material maps. No per-pixel 3D noise in the main shader.
 let materialPixels=null;
 function buildMaterialMaps(){
  if(materialPixels)return materialPixels;
  const size=256,clamp01=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  const wrap=(x,n)=>((x%n)+n)%n;
  const hash=(x,y,s)=>{let v=Math.imul(x+101,374761393)^Math.imul(y+73,668265263)^Math.imul(s+29,1274126177);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967296;};
  const noise=(u,v,n,s)=>{const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,f=a*a*(3-2*a),g=b*b*(3-2*b);
   return mix(mix(hash(wrap(i,n),wrap(j,n),s),hash(wrap(i+1,n),wrap(j,n),s),f),mix(hash(wrap(i,n),wrap(j+1,n),s),hash(wrap(i+1,n),wrap(j+1,n),s),f),g);};
  const cells=(u,v,n,s)=>{const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);let d=Infinity,d2=Infinity,r=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=i+dx,b=j+dy,aa=wrap(a,n),bb=wrap(b,n),px=x-a-.15-.70*hash(aa,bb,s),py=y-b-.15-.70*hash(aa,bb,s+1),q=px*px+py*py;
    if(q<d){d2=d;d=q;r=hash(aa,bb,s+2);}else if(q<d2)d2=q;
   }return [Math.sqrt(d),Math.sqrt(d2)-Math.sqrt(d),r];};
  const maps=Array.from({length:4},()=>new Uint8Array(size*size*4));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size,v=y/size,idx=(y*size+x)*4,g=hash(x,y,11),b=noise(u,v,5,4),f=noise(u,v,23,8);
   // Dense layered oval leaves with dark crevices and subtle central veins.
   let value=0,leafRand=0,vein=0;
   const n=15,X=u*n,Y=v*n,ix=Math.floor(X),iy=Math.floor(Y);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=ix+dx,c=iy+dy,aa=wrap(a,n),cc=wrap(c,n),r=hash(aa,cc,20);
    const px=X-a-.15-.7*hash(aa,cc,21),py=Y-c-.15-.7*hash(aa,cc,22),ang=(r-.5)*3.14,co=Math.cos(ang),si=Math.sin(ang);
    const U=px*co-py*si,V=px*si+py*co,shape=1-(U*U/((.31+.08*r)**2)+V*V/((.58+.13*r)**2));
    if(shape>value){value=shape;leafRand=r;vein=Math.max(0,1-Math.abs(U)*32)*Math.min(1,shape*4);}
   }
   const leaf=clamp01(value*5),lv=(.58+.42*b)*(.72+.28*f),lit=(.38+.62*clamp01(value*2))*lv;
   const hedge=[8+leaf*(20+36*leafRand)*lit+vein*8,17+leaf*(54+67*leafRand)*lit+vein*12,9+leaf*(16+25*leafRand)*lit+vein*5];
   // Irregular gravel stones, each with edge shadows and individual color.
   const [d,e,r]=cells(u,v,43,31),edge=clamp01(e*12),pebble=(.62+.38*clamp01(1-d))*(.53+.47*edge),gr=(57+78*r+22*b+13*g)*pebble;
   const gravel=[gr*1.04,gr*1.025,gr*.94];
   // Staggered masonry courses with chipped mortar and damp moss patches.
   const row=Math.floor(v*6),bx=u*5+(row%2)*.5,fx=bx-Math.floor(bx),fy=v*6-row;
   const seam=Math.min(fx,1-fx,fy,1-fy),mortar=clamp01((seam-.025+.022*(f-.5))/.07);
   const brick=hash(wrap(Math.floor(bx),5),row,42),moss=clamp01((b+.22*f-.68)*3.2),br=(88+57*brick+25*f+9*g)*(.8+.2*b);
   const masonry=[mix(45,br*(1-.22*moss),mortar),mix(49,br*(1-.03*moss),mortar),mix(48,br*(1-.29*moss),mortar)];
   // Limestone chips, small pits and broken mineral fissures.
   const [sd,se,sr]=cells(u+.055*(f-.5),v+.055*(b-.5),7,53);
   const crack=clamp01((.035-se)*30)*clamp01((sr-.22)*2.8),pit=clamp01((.21-noise(u,v,53,54))*7);
   const st=(105+68*b+35*f+12*g)*(1-.56*crack)*(1-.28*pit);
   const stone=[st*1.015,st,st*.94];
   for(const [k,c] of [hedge,gravel,masonry,stone].entries()){const ar=maps[k];for(let j=0;j<3;j++)ar[idx+j]=Math.max(0,Math.min(255,Math.round(c[j])));ar[idx+3]=255;}
  }
  return materialPixels=maps;
 }
 // Preserve all geometry; split static scene into bounded chunks for GPU culling.
 let renderChunks=null;
 function getRenderChunks(){
  if(renderChunks)return renderChunks;
  const bins=new Map(),v=geom.ground,step=7;
  for(let i=0;i<v.length;i+=21){
   const minX=Math.min(v[i],v[i+7],v[i+14]),maxX=Math.max(v[i],v[i+7],v[i+14]),minZ=Math.min(v[i+2],v[i+9],v[i+16]),maxZ=Math.max(v[i+2],v[i+9],v[i+16]);
   const key=maxX-minX>step||maxZ-minZ>step?'global':Math.floor((minX+maxX)/2/step)+':'+Math.floor((minZ+maxZ)/2/step);
   if(!bins.has(key))bins.set(key,[]);const a=bins.get(key);for(let j=0;j<21;j++)a.push(v[i+j]);
  }
  return renderChunks=Array.from(bins,([key,a])=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<a.length;i+=7)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[i+j]);hi[j]=Math.max(hi[j],a[i+j]);}
   const c=lo.map((n,j)=>(n+hi[j])/2),r=Math.hypot(...hi.map((n,j)=>(n-lo[j])/2));
   return {global:key==='global',data:new Float32Array(a),c,r};
  });
 }
 function visibleChunk(chunk,camera,angle,tilt,aspect){
  if(chunk.global)return true;
  const [x,y,z]=chunk.c.map((v,i)=>v-camera[i]),s=Math.sin(angle),c=Math.cos(angle),ct=Math.cos(tilt),st=Math.sin(tilt),front=x*s+z*c;
  const depth=front*ct+y*st,side=(x*c-z*s)*1.48/aspect,up=(y*ct-front*st)*1.48,r=chunk.r;
  return depth+r>=.032&&depth-r<=40&&Math.abs(side)<=depth+r*Math.hypot(1,1.48/aspect)&&Math.abs(up)<=depth+r*Math.hypot(1,1.48);
 }


 // A single baked directional-light visibility texture, three height layers.
 // Calculated once from wall footprints, not a real-time shadow render pass.
 let gardenShadowPixels=null;
 const moonVector=[-.38,.48,.79];
 function buildGardenShadow(){
  if(gardenShadowPixels)return gardenShadowPixels;
  const N=256,bytes=new Uint8Array(N*N*4).fill(255),sx=gardenSize/N,sz=gardenDepth/N;
  const obstacles=walls.map((r,i)=>({r,h:i<originalHedges.length?hedgeHeight:outerHeight}));
  gardenProps.forEach((p,i)=>obstacles.push({r:propWalls[i],h:p.kind==='bench'?.435:p.kind==='fountain'?1.01:.71}));
  function intersects(x,z,dx,dz,r){
   let a=0,b=1;for(const [o,d,lo,hi] of [[x,dx,r[0],r[2]],[z,dz,r[1],r[3]]]){
    if(Math.abs(d)<1e-8){if(o<lo||o>hi)return false;continue;}
    const t=(lo-o)/d,u=(hi-o)/d;a=Math.max(a,Math.min(t,u));b=Math.min(b,Math.max(t,u));if(a>b)return false;
   }return true;
  }
  for(const {r,h} of obstacles)for(let layer=0;layer<3;layer++){
   const ht=[.02,.72,1.42][layer],height=h-ht;if(height<=0)continue;
   const dx=moonVector[0]*height/moonVector[1],dz=moonVector[2]*height/moonVector[1];
   const minX=Math.max(0,Math.floor((r[0]-Math.max(0,dx))/sx)),maxX=Math.min(N-1,Math.ceil((r[2]-Math.min(0,dx))/sx));
   const minZ=Math.max(0,Math.floor((r[1]-Math.max(0,dz))/sz)),maxZ=Math.min(N-1,Math.ceil((r[3]-Math.min(0,dz))/sz));
   for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
    if(intersects((i+.5)*sx,(j+.5)*sz,dx,dz,r))bytes[(j*N+i)*4+layer]=0;
   }
  }
  return gardenShadowPixels=bytes;
 }

const frag=`precision highp float;
varying vec3 world,normal,local;varying float m,depth;
uniform vec3 cam;uniform vec2 dir;uniform float portrait,fogDistance;
uniform sampler2D hedgeMap,gravelMap,brickMap,stoneMap,shadowMap;
uniform vec2 shadowActor0,shadowActor1,shadowActor2;
uniform vec2 gardenExtent;
float actorShadow(vec2 p,vec2 a){vec2 d=p-a,v=vec2(.90,-1.86);float t=clamp(dot(d,v)/dot(v,v),0.,1.);float w=mix(.22,.12,t);return (1.-smoothstep(w*.65,w*1.7,length(d-v*t)))*(1.-.20*t);}
void main(){
 if(m>15.5&&m<16.5){gl_FragColor=vec4(.004,.004,.004,1.);return;}
 if(m>16.5&&m<17.5){gl_FragColor=vec4(.98,.70,.24,1.);return;}
 vec3 n=normalize(normal),col=vec3(.45,.45,.38);float wet=0.;
 vec2 wuv=abs(n.y)>.65?world.xz:vec2(abs(n.x)>.5?world.z:world.x,world.y);
 vec2 suv=abs(n.y)>.65?local.xz:vec2(abs(n.x)>.5?local.z:local.x,local.y);
 if(m>19.5){col=vec3(.065,.23,.36);wet=.95;} else if(m>18.5){col=vec3(.78,.55,.075);wet=.45;}
 else if(m>17.5){col=texture2D(brickMap,wuv*vec2(.42,.78)).rgb;wet=.17;}
 else if(m<.5){col=texture2D(stoneMap,wuv*1.1).rgb*.8;wet=.20;}
 else if(m<1.5){col=texture2D(hedgeMap,wuv*1.8).rgb*(.82+.18*smoothstep(.03,1.,world.y));col=mix(col,vec3(dot(col,vec3(.25,.60,.15))),.38);}
 else if(m<2.5){col=texture2D(gravelMap,world.xz*1.2).rgb*1.12;wet=.19;}
 else if(m<3.5){col=vec3(.20,.16,.105)*(.72+.28*texture2D(stoneMap,wuv*vec2(1.9,.35)).r);}
 else if(m<4.5){col=vec3(.032,.052,.043);}
 else if(m<5.5){col=vec3(.14,.17,.15);wet=.34;}
 else if(m<6.5){col=vec3(1.,.72,.36);}
 else if(m<7.5||(m>13.5&&m<14.5)){col=texture2D(stoneMap,suv*1.6).rgb;col=mix(col,vec3(.19,.24,.16),.19*(1.-smoothstep(.04,.8,local.y)));if(m>13.5)col*=.70;wet=.10;}
 else if(m>14.5){col=vec3(.035,.038,.035);}
 else if(m<8.5){col=vec3(.055,.052,.046);}
 else if(m<9.5){col=vec3(.67,.82,.65);}
 else if(m>12.5){col=vec3(.99,.16,.04);}
 else if(m>11.5){col=vec3(.10,.11,.11);}
 else{col=vec3(.36,.29,.19);}
 vec3 toCam=normalize(cam-world);
 vec3 moon=normalize(vec3(-.38,.48,.79));float ndl=max(0.,dot(n,moon));
 vec3 baked=texture2D(shadowMap,clamp(world.xz/gardenExtent,vec2(0.),vec2(1.))).rgb;
 float moonVis=world.y<.72?mix(baked.r,baked.g,clamp(world.y/.72,0.,1.)):mix(baked.g,baked.b,clamp((world.y-.72)/.70,0.,1.));
 if(world.y>1.42)moonVis=mix(moonVis,1.,smoothstep(1.42,2.15,world.y));
 if(m>1.5&&m<2.5&&portrait<.5){
  float shadow=max(actorShadow(world.xz,shadowActor0),max(actorShadow(world.xz,shadowActor1),actorShadow(world.xz,shadowActor2)));
  moonVis*=1.-.85*shadow;
 }
 float ao=m<1.5?.69+.31*smoothstep(.02,.44,world.y):1.;
 // Blue moonlit surfaces with deep neutral-blue occluded shadows; no flashlight.
 vec3 ambient=vec3(.095,.21,.39);
 vec3 direct=vec3(.22,.61,1.30)*(ndl*.55+.45*max(n.y,0.))*moonVis;
 vec3 light=(ambient+direct)*ao;
 float rim=pow(1.-max(0.,dot(n,toCam)),2.)*ndl*moonVis;
 if(m>6.5&&m<7.5)light+=vec3(.03,.10,.23)*rim;
 if(portrait>.5)light=vec3(.71,.85,1.15)*(.29+.49*ndl)+.50*max(0.,dot(n,vec3(-.45,.52,-.67)));
 float sheen=wet*pow(max(0.,dot(n,normalize(toCam+moon))),16.)*moonVis*.42;
 float f=depth/(portrait>.5?12.:fogDistance*1.06);
 float fog=exp(-f*f*(portrait>.5?1.:.66+.58*exp(-max(world.y,0.)*1.6)));
 if((m>5.5&&m<6.5)||(m>8.5&&m<9.5)||(m>12.5&&m<13.5))light=vec3(1.25);
 gl_FragColor=vec4(mix(portrait>.5?vec3(.021,.033,.033):vec3(.025,.068,.145),col*light+vec3(.16,.45,.95)*sheen,fog),1.);

}`;
function adaptiveSceneScale(){let last=0,seconds=0,frames=0,scale=1;return()=>{const now=performance.now(),dt=(now-last)/1000;last=now;if(dt<=0||dt>1.5){seconds=frames=0;return scale}seconds+=dt;frames++;if(seconds>=1.2&&frames>=4){const fps=frames/seconds;scale=fps<20?Math.max(.55,scale-.15):fps<32?Math.max(.65,scale-.08):fps>52?Math.min(1,scale+.05):scale;seconds=frames=0}return scale}}
function renderer(canvas){const qualityScale=adaptiveSceneScale();let gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl)return softwareRenderer(canvas);function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let uniforms={};for(let key of ['cam','dir','rot','origin','aspect','tilt','portrait','fogDistance','gardenExtent','shadowActor0','shadowActor1','shadowActor2'])uniforms[key]=gl.getUniformLocation(program,key);let attr=['pos','norm','material'].map(k=>gl.getAttribLocation(program,k));for(let a of attr)gl.enableVertexAttribArray(a);let buffers={};for(let [key,data] of Object.entries(geom)){if(key==='ground')continue;let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);buffers[key]=b}const chunks=getRenderChunks().map(c=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,c.data,gl.STATIC_DRAW);return {...c,buffer:b};});
 const textures=buildMaterialMaps().map((data,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);return t;});
 ['hedgeMap','gravelMap','brickMap','stoneMap'].forEach((k,i)=>gl.uniform1i(gl.getUniformLocation(program,k),i));
 const shadowTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+4);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,buildGardenShadow());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.uniform1i(gl.getUniformLocation(program,'shadowMap'),4);gl.uniform2f(uniforms.gardenExtent,gardenSize,gardenDepth);gl.enable(gl.DEPTH_TEST);
const sky=gl.createProgram();gl.attachShader(sky,shader(gl.VERTEX_SHADER,`attribute vec2 xy;varying vec2 uv;void main(){uv=xy;gl_Position=vec4(xy,0.,1.);}`));gl.attachShader(sky,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 uv;uniform vec2 heading;uniform float ratio,pitch;void main(){float y=uv.y/1.48;float front=cos(pitch)-y*sin(pitch);vec3 ray=normalize(vec3(heading.x*front+heading.y*uv.x*ratio/1.48,y*cos(pitch)+sin(pitch),heading.y*front-heading.x*uv.x*ratio/1.48));vec3 skyCol=mix(vec3(.025,.068,.145),vec3(.007,.026,.092),smoothstep(.0,.72,ray.y));float moon=dot(ray,normalize(vec3(-.38,.48,.79)));float cloud=sin(ray.x*16.+ray.z*9.+sin(ray.z*17.)*1.2)+.48*sin(ray.x*33.-ray.z*24.);float veil=smoothstep(.28,1.1,cloud)*smoothstep(.03,.23,ray.y)*(1.-smoothstep(.52,.85,ray.y));skyCol+=vec3(.018,.045,.10)*veil+vec3(.035,.17,.34)*pow(max(0.,moon),38.)+vec3(.20,.62,.92)*pow(max(0.,moon),420.)+vec3(.66,.91,1.)*smoothstep(.9986,.9991,moon)*(1.-.32*veil);gl_FragColor=vec4(skyCol,1.);}`));gl.linkProgram(sky);if(!gl.getProgramParameter(sky,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(sky));const skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const skyXY=gl.getAttribLocation(sky,'xy'),skyHeading=gl.getUniformLocation(sky,'heading'),skyRatio=gl.getUniformLocation(sky,'ratio'),skyPitch=gl.getUniformLocation(sky,'pitch');
return function(camera,angle,tilt,statues,switches,portrait=false,time=0,studio=false,menuScene=false){let ratio=Math.min(1.0,1000/Math.max(1,canvas.clientWidth),780/Math.max(1,canvas.clientHeight))*(portrait?1:qualityScale()),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.clearColor(...(portrait||studio?[.021,.033,.033,1]:[.025,.068,.145,1]));gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!studio&&!portrait){gl.disable(gl.DEPTH_TEST);for(const a of attr)gl.disableVertexAttribArray(a);gl.useProgram(sky);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.enableVertexAttribArray(skyXY);gl.vertexAttribPointer(skyXY,2,gl.FLOAT,false,0,0);gl.uniform2f(skyHeading,Math.sin(angle),Math.cos(angle));gl.uniform1f(skyRatio,w/h);gl.uniform1f(skyPitch,tilt);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyXY);gl.useProgram(program);for(const a of attr)gl.enableVertexAttribArray(a);gl.enable(gl.DEPTH_TEST);}gl.uniform3fv(uniforms.cam,camera);gl.uniform2f(uniforms.dir,Math.sin(angle),Math.cos(angle));gl.uniform1f(uniforms.aspect,w/h);gl.uniform1f(uniforms.tilt,tilt);gl.uniform1f(uniforms.fogDistance,levels[prefs.level].fog);gl.uniform1f(uniforms.portrait,portrait?1:0);for(let j=0;j<3;j++){const s=!portrait&&statues[j];gl.uniform2f(uniforms['shadowActor'+j],s?s.x:-100,s?s.z:-100);}function draw(k,x,y,z,a=0){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[k]);attr.forEach((l,i)=>gl.vertexAttribPointer(l,i===2?1:3,gl.FLOAT,false,28,i*12));gl.uniform2f(uniforms.rot,Math.sin(a),Math.cos(a));gl.uniform3f(uniforms.origin,x,y,z);gl.drawArrays(gl.TRIANGLES,0,geom[k].length/7)}if(!studio){gl.uniform2f(uniforms.rot,0,1);gl.uniform3f(uniforms.origin,0,0,0);for(const chunk of chunks){if(!visibleChunk(chunk,camera,angle,tilt,w/h))continue;gl.bindBuffer(gl.ARRAY_BUFFER,chunk.buffer);attr.forEach((l,i)=>gl.vertexAttribPointer(l,i===2?1:3,gl.FLOAT,false,28,i*12));gl.drawArrays(gl.TRIANGLES,0,chunk.data.length/7);}}if(!portrait&&!menuScene){paintTraps(camera,time,draw);paintGate(switches,draw);}for(let s of switches)if(!s.on)draw('off',s.x,0,s.z);if(!portrait)for(const s of nearbyDecoys(camera,angle))draw('decoy',s.x,.09,s.z,s.heading);drawActors(statues,portrait,draw,!menuScene)}}
// Tile-binned software projection for browsers that disable GPU contexts.
let groundBatches=null;
function softwareRenderer(canvas){
const ctx=canvas.getContext('2d'),palette=[[110,115,95],[76,113,67],[119,118,100],[69,59,44],[8,15,20],[45,50,44],[255,190,112],[171,171,150],[21,21,20],[180,209,171],[],[103,86,61],[34,36,37],[244,48,17],[104,104,98],[18,19,18],[1,1,1],[250,178,61],[128,131,136],[235,177,27],[24,83,130]];
if(!groundBatches){let bins=new Map(),v=geom.ground;for(let i=0;i<v.length;i+=21){let key=i<6*7||v[i+6]===18?-1:Math.floor(v[i]/4)+32*Math.floor(v[i+2]/4);if(!bins.has(key))bins.set(key,[]);for(let j=0;j<21;j++)bins.get(key).push(v[i+j])}groundBatches=[...bins].map(([key,v])=>({key,v:new Float32Array(v)}))}
let frame,depth;const qualityScale=adaptiveSceneScale();return function(cam,yaw,tilt,statues,switches,poster=false,time=0,studio=false,menuScene=false){
let scale=Math.min(1,(poster?860:480)/canvas.clientWidth,(poster?850:400)/canvas.clientHeight)*(poster?1:qualityScale()),W=Math.max(1,Math.round(canvas.clientWidth*scale)),H=Math.max(1,Math.round(canvas.clientHeight*scale));if(!frame||W!==canvas.width||H!==canvas.height){canvas.width=W;canvas.height=H;frame=ctx.createImageData(W,H);depth=new Float32Array(W*H)}
let pix=new Uint32Array(frame.data.buffer),sn=Math.sin(yaw),cs=Math.cos(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),focus=H*.74;pix.fill(poster?0xff0a0906:0xff251106);depth.fill(0);
function mesh(v,ox,oz,rot,oy=0){let sr=Math.sin(rot),cr=Math.cos(rot);for(let i=0;i<v.length;i+=21){let poly=[],m=v[i+6],nx=v[i+3]*cr+v[i+5]*sr,ny=v[i+4],nz=v[i+5]*cr-v[i+3]*sr;
for(let j=i;j<i+21;j+=7){let X=v[j]*cr+v[j+2]*sr+ox,Y=v[j+1]+oy,Z=v[j+2]*cr-v[j]*sr+oz,dx=X-cam[0],dy=Y-cam[1],dz=Z-cam[2],f=dx*sn+dz*cs;poly.push([dx*cs-dz*sn,dy*ct-f*st,f*ct+dy*st,X,Y,Z])}
if(poly.every(a=>a[2]<.04)||poly.every(a=>a[2]>24))continue;
if(poly.some(a=>a[2]<.04)){let cut=[];for(let j=0;j<3;j++){let a=poly[j],b=poly[(j+1)%3];if(a[2]>=.04)cut.push(a);if((a[2]>=.04)!==(b[2]>=.04)){let t=(.04-a[2])/(b[2]-a[2]);cut.push(a.map((n,k)=>n+(b[k]-n)*t))}}poly=cut}
let proj=poly.map(a=>[W/2+focus*a[0]/a[2],H/2-focus*a[1]/a[2],1/a[2],a[3]/a[2],a[4]/a[2],a[5]/a[2]]),base=palette[m],ambient=.40+.25*Math.max(0,ny*.82-nx*.45-nz*.35),front=.48+.52*Math.max(0,-nx*sn-nz*cs),key=poster?.46*Math.max(0,ny*.46-nx*.45-nz*.7):0;
for(let j=1;j<proj.length-1;j++){let [a,b,c]=[proj[0],proj[j],proj[j+1]],x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.floor(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.floor(Math.max(a[1],b[1],c[1])));if(x0>x1||y0>y1)continue;let det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<.001)continue;let ax=(b[1]-c[1])/det,ay=(c[0]-b[0])/det,bx=(c[1]-a[1])/det,by=(a[0]-c[0])/det;
for(let y=y0;y<=y1;y++){let u=ax*(x0-c[0])+ay*(y-c[1]),v=bx*(x0-c[0])+by*(y-c[1]);for(let x=x0;x<=x1;x++,u+=ax,v+=bx){let w=1-u-v;if(u<0||v<0||w<0)continue;let iz=u*a[2]+v*b[2]+w*c[2],idx=y*W+x;if(iz<=depth[idx])continue;depth[idx]=iz;let z=1/iz,X=(u*a[3]+v*b[3]+w*c[3])*z,Y=(u*a[4]+v*b[4]+w*c[4])*z,Z=(u*a[5]+v*b[5]+w*c[5])*z,grain=(Math.imul(Math.floor(X*132),73856093)^Math.imul(Math.floor(Y*132),19349663)^Math.imul(Math.floor(Z*132),83492791))>>>0;let tex=.8+.32*(grain%101)/100;
if(m===0||m===18){let row=Math.floor((m===2?Z:Y)*3.2),tile=(m===2?X:Math.abs(nx)>.5?Z:X)*2+(row&1)*.5;if(tile-Math.floor(tile)<.056||((m===2?Z:Y)*3.2-row)<.09)tex*=.55}
let fog=Math.exp(-Math.pow(z/(poster?12:levels[prefs.level].fog),2)),light=m===6||m===9||m===13?1.3:ambient+key+front/(1+.13*z*z);let L=m===17?1:light*tex*fog;let r=Math.min(255,(poster?6:6)*(1-fog)+base[0]*L*(poster?.88:.30)),g=Math.min(255,(poster?9:17)*(1-fog)+base[1]*L*(poster?1:.63)),bval=Math.min(255,(poster?10:37)*(1-fog)+base[2]*L*(poster?1.13:1.35));pix[idx]=0xff000000|((bval|0)<<16)|((g|0)<<8)|(r|0)}}}}
}
if(!studio)for(let {key,v} of groundBatches){if(key!==-1){let dx=(key%32)*4+2-cam[0],dz=Math.floor(key/32)*4+2-cam[2];if(dx*dx+dz*dz>400||dx*sn+dz*cs< -4)continue}mesh(v,0,0,0)}if(!poster&&!menuScene){paintTraps(cam,time,(k,x,y,z)=>mesh(geom[k],x,z,0,y));paintGate(switches,(k,x,y,z,a=0)=>mesh(geom[k],x,z,a,y));}for(let s of switches)if(!s.on)mesh(geom.off,s.x,s.z,0);if(!poster)for(const s of nearbyDecoys(cam,yaw))mesh(geom.decoy,s.x,s.z,s.heading);drawActors(statues,poster,(k,x,y,z,h)=>mesh(geom[k],x,z,h,y),!menuScene);ctx.putImageData(frame,0,0)}}
