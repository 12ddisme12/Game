import * as T from 'three';

// The left and right halves of the face atlas have different eye heights.
export function faceExpression(material, female, irisColor = 0x944d28) {
  const blink = {value: 0};
  const smile = {value: 0};
  const gaze = {value: 0};
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {blink, smile, gaze, irisTint: {value: new T.Color(irisColor)}, female: {value: Number(female)}});
    shader.fragmentShader = `
      uniform float blink, smile, gaze, female;
      uniform vec3 irisTint;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 coord = vec2(2.0*vMapUv.x-female,vMapUv.y);
      float side = sign(coord.x-0.5);
      float x = abs(coord.x-0.5);
      float eyeCenter = mix(0.249,0.241,female);
      float y = mix(0.688,0.666,female) + (x-eyeCenter)*mix(0.091,0.186,female);
      float eye = (1.0-smoothstep(0.10,0.168,abs(x-eyeCenter)))
                * (1.0-smoothstep(0.056,0.096,abs(coord.y-y)));
      float lip = (1.0-smoothstep(0.05,0.128,abs(coord.y-0.165)))
                * (1.0-smoothstep(0.14,0.23,x));
      vec2 uv = vMapUv;
      uv.y -= lip*smoothstep(0.02,0.16,x)*smile;
      uv.x -= gaze*eye*(1.-smoothstep(.031,.081,abs(x-eyeCenter)));
      vec3 albedo = texture2D(map,uv).rgb;
      if (eye > 0.) {
        float seam = y - .027 + 1.24*pow(abs(x-eyeCenter),2.);
        float open = max(0.025,1.0-blink);
        float sampleY = y + (coord.y-mix(y,seam,blink))/open;
        vec3 lid = texture2D(map,vec2(vMapUv.x,y-.093)).rgb;
        vec3 iris = texture2D(map,vec2(uv.x,clamp(sampleY,y-.065,y+.065))).rgb;
        float visible = 1.-smoothstep(.043,.064,abs(sampleY-y));
        vec3 closing = mix(lid,iris,visible);
        float lash = 1.-smoothstep(.003,.009,abs(coord.y-seam));
        closing = mix(closing,vec3(.045,.012,.019),lash*blink);
        albedo = mix(albedo,closing,eye*smoothstep(.0,.32,blink));
        vec2 pupil = vec2(coord.x-side*eyeCenter-.5-2.*gaze,coord.y-y);
        float radius = length(pupil);
        float pigment = smoothstep(.012,.023,radius)*(1.-smoothstep(.038,.052,radius));
        pigment *= (1.-smoothstep(.028,.052,abs(pupil.y))) * (1.-blink);
        albedo = mix(albedo,irisTint*(.24+1.5*albedo.r),pigment*.84);
        float glint = distance(vec2(coord.x-side*eyeCenter-.5-2.*gaze+.012,coord.y-y-.014),vec2(0.));
        albedo += vec3(.96,.91,.83)*(1.-smoothstep(.003,.012,glint))*open;
        float lower = length(pupil - vec2(.014,-.021));
        albedo += irisTint*.42*(1.-smoothstep(.002,.012,lower))*open;
      }
      diffuseColor.rgb *= albedo;
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      // Skin oils vary across the cheeks, nose, lips and tear line.
      float tZone = (1.-smoothstep(.025,.15,x))*smoothstep(.26,.51,coord.y);
      float wet = max(eye * (1.-smoothstep(.024,.056,abs(coord.y-y))),lip*.61);
      vec2 grain = coord*vec2(282.,326.);
      float detail = 1.-smoothstep(.25,1.25,length(fwidth(grain)));
      float pores = sin(grain.x*3.+sin(grain.y*1.7))*cos(grain.y*2.3+sin(grain.x));
      roughnessFactor = clamp(.54-.117*tZone-.29*wet+.063*pores*detail,.23,.62);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal = normalize(normal + vec3(pores, sin(grain.y*2.9),0.)*.019*detail*(1.-wet));
    `).replace('#include <opaque_fragment>', `
      float rim = pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.6);
      outgoingLight += vec3(.32,.125,.092)*diffuseColor.rgb*rim;
      float wrap = 1.-smoothstep(.02,.65,dot(normal,normalize(vViewPosition)));
      outgoingLight += diffuseColor.rgb*vec3(.061,.018,.013)*wrap;
      outgoingLight += vec3(.021,.003,.004)*lip;
      #include <opaque_fragment>
    `);
  };
  return (t, pose) => {
    const rest = pose === 'idle';
    const cycle = (t + (female ? 0.32 : 0)) % 4.65;
    blink.value = pose === 'meditate' ? 1 : 1 - T.MathUtils.smoothstep(Math.abs(cycle - 3.55), .019, .113);
    smile.value = rest ? .013 + .006 * Math.sin(1.1*t) : -.005;
    gaze.value = rest ? .0038 * Math.sin(t * 1.45) : 0;
  };
}

// Curved fabric bands share a smooth, bevelled cross section instead of round piping.
export function sash(parent, points, width, cloth, border) {
  const rail = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const rows = 32;
  const geo = new T.PlaneGeometry(1,1,8,rows);
  const pos = geo.attributes.position;
  const seams = [[],[]];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const p = rail.getPoint(t);
    const tangent = rail.getTangent(t);
    const direction = new T.Vector3(-tangent.y,tangent.x,0).normalize();
    for (let j = 0; j <= 8; j++) {
      const x = j / 4 - 1;
      const v = p.clone().addScaledVector(direction, x*width*(0.73+0.27*Math.sin(t*Math.PI)));
      v.z += .012*(1-x*x);
      pos.setXYZ(i*9+j,v.x,v.y,v.z);
      if (j === 0 || j === 8) seams[j/8].push(v);
    }
  }
  geo.computeVertexNormals();
  parent.add(new T.Mesh(geo,cloth));
  for (const seam of seams) {
    parent.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seam),32,.0036,6),border));
  }
}

// Flared, scalloped lamellae that follow the shoulder down to the sleeve.
export function shoulderPlates(arm, side, female, enamel, trim, metal) {
  const steps = 64;
  for (let layer = 0; layer < 3; layer++) {
    const shape = new T.PlaneGeometry(1,1,steps,10);
    const pos = shape.attributes.position;
    const edge = [];
    for (let row = 0; row <= 10; row++) {
      const t = row / 10;
      for (let i = 0; i <= steps; i++) {
        const theta = i/steps * Math.PI*2;
        const out = Math.max(0,side*Math.sin(theta));
        const radius = (.102 + layer*.006) * (female ? .92 : 1.05);
        const flare = .046 * out**3 * (1.32-layer*.36);
        const width = radius*(.71+.39*t)+flare*t;
        const x = Math.sin(theta)*width;
        const y = .066 - .054*layer - .091*t + flare*t*t
          - .032*Math.cos(theta)**8*t + .012*Math.sin(Math.PI*t);
        const z = Math.cos(theta)*radius*(.78+.39*t);
        pos.setXYZ(row*(steps+1)+i,x,y,z);
        if (row === 10) edge.push(new T.Vector3(x,y,z));
      }
    }
    shape.computeVertexNormals();
    const plate = new T.Mesh(shape, layer === 1 ? metal : enamel);
    if (layer === 1) {
      const uv = shape.attributes.uv;
      for (let i=0; i<uv.count; i++) {
        uv.setXY(i,.005+.49*uv.getX(i),.005+.49*uv.getY(i));
      }
      plate.userData.ornament = 2;
    }
    arm.add(plate);
    arm.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge),steps,.0043,6),trim));
  }
}
