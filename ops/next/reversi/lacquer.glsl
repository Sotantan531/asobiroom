        // Slightly domed pearl, a thin hand-polished lip and the warm
        // reflection of the wooden surround grazed at the disc edge.
        float radius=length(local.xz);
        float pixel=max(.008,fwidth(radius)*.85);
        float rim=1.-smoothstep(.003,.012+pixel,abs(radius-.352));
        rim*=.015/(.015+pixel);
        float pearlFlow=sin(47.*local.x+17.*local.z+2.5*sin(14.*local.z+local.x*8.));
        float band=1.-smoothstep(.016,.031,abs(radius-.305));
        vec3 nacre=vec3(.021,.015,.009)*pearlFlow*side;
        vec3 rail=vec3(.34,.176,.068)*smoothstep(.3,.96,-R.y);
        vec3 joint=vec3(.7,.43,.175)*(.22+.22*max(N.x,0.))*rim;
        vec3 polish=vec3(.013,.022,.031)*pow(max(dot(R,normalize(vec3(.22,.76,-.48))),0.),4.);
        gl_FragColor=vec4((body+nacre)*fill+specular+rail+joint+polish*(1.-side*.75)+band*.004,1.);
