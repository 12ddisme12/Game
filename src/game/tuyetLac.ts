import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ProceduralTexturePack } from './textures.ts';
// CC0 material maps from polyhaven.com/a/<asset name>. The tree uses the
// diffuse and opacity maps from tree_small_02 packed into a single texture.
import wood from '../assets/tuyetLac/weathered_brown_planks_Diffuse.webp';
import woodNormal from '../assets/tuyetLac/weathered_brown_planks_nor_gl.webp';
import stone from '../assets/tuyetLac/grassy_cobblestone_Diffuse.webp';
import stoneNormal from '../assets/tuyetLac/grassy_cobblestone_nor_gl.webp';
import roof from '../assets/tuyetLac/grey_roof_tiles_Diffuse.webp';
import roofNormal from '../assets/tuyetLac/grey_roof_tiles_nor_gl.webp';
import soil from '../assets/tuyetLac/forest_ground_04_Diffuse.webp';
import leaves from '../assets/tuyetLac/tree_small_02.webp';

const steps = 10;
const rise = .18;
const run = .27;
const deck = steps * rise;
const halfWidth = 2.65;
const halfDepth = 1.48;
const centerZ = 8;
const houses = [[8.9,-7.8,1],[-9.8,-15.1,.85],[10.7,-18,.86],[-6,-27,.72],[8,-31,.78]];

export function villageHeight(x: number, z: number) {
  const distance = Math.max(0, Math.abs(x)-halfWidth, Math.abs(z-centerZ)-halfDepth);
  return Math.max(0, steps - Math.ceil(distance/run - 1e-7)) * rise;
}

export function blockedInVillage(x: number, z: number) {
  const lateral = Math.abs(x);
  if (Math.abs(z-6.86)<.2 && lateral>1.18 && lateral<2.58) return true;
  if (Math.abs(z-9.14)<.2 && Math.abs(lateral-2.35)<.23) return true;
  return houses.some(([cx,cz,size]) => Math.abs(x-cx)<3.18*size && Math.abs(z-cz)<2.18*size);
}

export function buildVillage(tex: ProceduralTexturePack) {
  const group = new T.Group();
  const loader = new T.TextureLoader();
  const textures: T.Texture[] = [];
  function load(url: string, normal = false) {
    const map = loader.load(url);
    if (!normal) map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    textures.push(map);
    return map;
  }
  function surface(url: string, normal: string | null, color: number) {
    return new T.MeshStandardMaterial({
      map: load(url), normalMap: normal ? load(normal,true) : null,
      roughness: .88, color, side: T.DoubleSide
    });
  }
  const boards = surface(wood,woodNormal,0xf2d1a6);
  const path = surface(stone,stoneNormal,0xc3cbd0);
  const shingles = surface(roof,roofNormal,0x7891a2);
  const earth = surface(soil,null,0x808a56);
  const beams = boards.clone();
  beams.color.setHex(0x926645);
  const plaster = new T.MeshStandardMaterial({color:0xbba98a,roughness:.96});
  const paper = new T.MeshStandardMaterial({color:0x925324,emissive:0xee903d,emissiveIntensity:.43});
  const shadow = new T.MeshBasicMaterial({map:tex.contactShadow,transparent:true,depthWrite:false,opacity:.91});
  const overhead: T.BufferGeometry[] = [];
  const batches = new Map<T.Material,T.BufferGeometry[]>();
  const stepsGroup = new T.Group();
  const roofGroup = new T.Group();
  group.add(stepsGroup,roofGroup);
  let seed = 9837;
  function rand() {
    seed = Math.imul(seed,1664525)+1013904223 >>> 0;
    return seed/4294967296;
  }
  function add(geometry: T.BufferGeometry, mat: T.Material) {
    if (!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat)!.push(geometry);
  }
  function block(mat: T.Material,x: number,y: number,z: number,w: number,h: number,d: number,angle = 0) {
    const geo = new T.BoxGeometry(w,h,d);
    const {position,normal,uv} = geo.attributes;
    // World-scale grain across the broad faces, with no stretched end grain.
    for (let i=0; i<uv.count; i++) {
      const u = normal.getX(i) ? position.getZ(i) : position.getX(i);
      const v = normal.getY(i) ? position.getZ(i) : position.getY(i);
      uv.setXY(i, u/2.7 + x, v/2.7 + y);
    }
    geo.rotateY(angle).translate(x,y,z);
    if (y > deck+2.7 && Math.abs(z-centerZ)<3) overhead.push(geo);
    else add(geo,mat);
  }
  function shade(x:number,z:number,w:number,d:number) {
    add(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,.058,z),shadow);
  }
  // The walkway is slightly above the existing roads at the village crossroads.
  const court = new T.CircleGeometry(18.5,80);
  const {position,uv} = court.attributes;
  for (let i=0; i<uv.count; i++) uv.setXY(i,position.getX(i)/3.3,position.getY(i)/3.3);
  add(court.rotateX(-Math.PI/2).translate(0,.032,0),earth);
  function paving(x:number,z:number,w:number,d:number) {
    const slab = new T.PlaneGeometry(w,d,15,28);
    const {position,uv} = slab.attributes;
    for (let i=0; i<position.count; i++) {
      const dx = position.getX(i), dz = position.getY(i);
      const edge = (2*dx/w)**8;
      position.setX(i,dx + edge*(rand()-.5)*.68);
      uv.setXY(i,(dx+x)/4.1,(dz-z)/4.1);
    }
    add(slab.rotateX(-Math.PI/2).translate(x,w>5 ? .046 : .044,z),path);
  }
  paving(0,-1,4.65,34);
  paving(-.08,1,14,3.65);
  for (let i=0; i<steps; i++) {
    const w = 2*(halfWidth+run*i);
    const d = 2*(halfDepth+run*i);
    const stair = new T.BoxGeometry(w,rise,d);
    const uv = stair.attributes.uv;
    for (let j=0; j<uv.count; j++) uv.setXY(j,uv.getX(j)*w/2.2,uv.getY(j)*d/2.2);
    const tread = new T.Mesh(stair,i===0 ? boards : path);
    tread.position.set(0,deck-(i+.5)*rise,centerZ);
    tread.castShadow = tread.receiveShadow = true;
    stepsGroup.add(tread);
  }
  // A shaded timber lookout above the road. Keep the stairs open on all sides.
  for (const sign of [-1,1]) {
    const railX = sign * 1.89;
    for (const y of [.31,.83]) block(beams,railX,deck+y,6.86,1.04,.086,.1);
    for (let k=0; k<5; k++) {
      block(beams,sign*(1.37+.20*k),deck+.5,6.86,.062,.7,.055);
    }
    block(beams,sign*1.36,deck+.48,6.86,.125,.965,.122);
    block(boards,sign*1.36,deck+.96,6.86,.155,.064,.155);
  }
  for (const x of [-2.35,2.35]) {
    for (const z of [6.86,9.14]) {
      block(beams,x,deck+1.69,z,.21,3.38,.21);
      block(path,x,deck+.14,z,.36,.28,.36);
      for (const y of [.31,2.87,3.14]) block(boards,x,deck+y,z,.31,.095,.31);
      block(beams,x,deck+3.13,z,.86,.16,.32);
    }
    block(beams,x,deck+3.33,8,.22,.26,4.32);
  }
  function tiledRoof(cx:number, y:number, cz:number, width:number,depth:number, height:number, overhead=false) {
    for (const side of [-1,1]) {
      const geo = new T.PlaneGeometry(1,1,24,10);
      const {position,uv} = geo.attributes;
      for (let i=0; i<position.count; i++) {
        const u = uv.getX(i)*2-1, t=1-uv.getY(i);
        const eave = Math.pow(Math.abs(u),5)*t*t;
        position.setXYZ(i,cx+u*width*(.85+.15*t),
          y+height*(1-t)**1.56+eave*.54,cz+side*t*depth);
        uv.setXY(i,u*width/2.4,(1-t)*depth/1.7);
      }
      geo.computeVertexNormals();
      if (overhead) {
        const canopy = new T.Mesh(geo,shingles);
        canopy.castShadow = true;
        roofGroup.add(canopy);
      } else add(geo,shingles);
    }
    block(beams,cx,y+height,cz,1.8*width,.18,.24);
  }
  tiledRoof(0,deck+3.48,8,3.65,2.15,1.06,true);
  for (let i=0; i<9; i++) block(beams,0,deck+3.34,6.15+i*.46,6.45,.14,.14);

  const rafters = new T.Mesh(mergeGeometries(overhead), beams);
  roofGroup.add(rafters);
  for (const geo of overhead) geo.dispose();
  for (const [x,z,s] of houses) {
    shade(x,z,12*s,9*s);
    block(path,x,.3*s,z,6.6*s,.6*s,4.7*s);
    block(plaster,x,1.8*s,z,6*s,2.54*s,4*s);
    block(boards,x,.9*s,z,6.06*s,.85*s,4.08*s);
    for (const sign of [-1,1]) {
      const front = z+sign*2.12*s;
      block(beams,x,1.51*s,front,1.25*s,2.08*s,.15*s);
      for (let j=-3; j<=3; j++) {
        block(beams,x+j*s,1.8*s,front,.14*s,2.95*s,.21*s);
      }
      for (const side of [-1,1]) {
        const wx = x + side*1.98*s;
        block(paper,wx,1.83*s,front,1.85*s,1.04*s,.08);
        for (let k=-4; k<=4; k++) block(beams,wx+k*.216*s,1.83*s,front+sign*.06,.042,1.1*s,.08);
        for (const h of [1.28,1.8,2.38,2.86]) block(beams,wx,h*s,front+sign*.06,2.04*s,.065,.1);
      }
      block(beams,x,3*s,front,6.92*s,.23,.39);
      for (let j=0; j<3; j++) block(path,x,(.49-.18*j)*s,front+sign*(.3+j*.32)*s,2*s,.18*s,.36*s);
    }
    tiledRoof(x,3.02*s,z,4*s,3.05*s,1.74*s);
  }

  const bark = beams.clone();
  bark.color.setHex(0x715841);
  const foliage = new T.MeshLambertMaterial({
    map:load(leaves),alphaTest:.4,side:T.DoubleSide,
    emissive:0x152208,emissiveIntensity:.32,
  });
  const trees = [[-10,1.5,.89],[6.35,.6,1.02],[-9.8,5.2,.95],[10,4,.97],
    [-13,-10,.83],[14,-14,1.05],[14,-11,1.44],[-15,-4,1.26]];
  for (let i=0; i<26; i++) {
    const sign = i%2 ? 1 : -1;
    trees.push([sign*(5+rand()*18),-19-rand()*17,.8+rand()*.92]);
  }
  // Only sample the twig region of the leaf atlas, excluding the trunk strips.
  const twig = new T.PlaneGeometry(.8,1);
  const leafUV = twig.attributes.uv;
  for (let i=0; i<leafUV.count; i++) {
    leafUV.setXY(i,.012+.705*leafUV.getX(i),.12+.87*leafUV.getY(i));
  }
  const sprays = new T.InstancedMesh(twig,foliage,trees.length*63);
  const dummy = new T.Object3D();
  const color = new T.Color();
  let count = 0;
  function limb(start:T.Vector3,end:T.Vector3,r:number) {
    const direction = end.clone().sub(start);
    const branch = new T.CylinderGeometry(r*.45,r,direction.length(),7);
    const pivot = start.clone().lerp(end,.5);
    branch.applyQuaternion(new T.Quaternion().setFromUnitVectors(T.Object3D.DEFAULT_UP,direction.normalize()));
    branch.translate(pivot.x,pivot.y,pivot.z);
    add(branch,bark);
  }
  for (const [x,z,s] of trees) {
    const base = new T.Vector3(x,-.12,z);
    const fork = new T.Vector3(x+rand()-.5,2.44*s,z+rand()-.5);
    limb(base,fork,.25*s);
    if (z>-18) shade(x,z,7*s,5*s);
    for (let j=0; j<7; j++) {
      const angle = j*2.4+x;
      const reach = s*(2.43-j*.25);
      const tip = fork.clone().add(new T.Vector3(Math.sin(angle)*reach,s*(1.03+j*.49),Math.cos(angle)*reach));
      const bend = fork.clone().lerp(tip,.48);
      bend.y += .28*s;
      limb(fork,bend,.122*s);
      limb(bend,tip,.07*s);
      for(let k=0; k<9; k++) {
        const a = k*2.4;
        const radius = Math.sqrt(rand())*1.33*s;
        dummy.position.copy(tip);
        dummy.position.x += Math.cos(a)*radius;
        dummy.position.y += (rand()-.5)*1.44*s;
        dummy.position.z += Math.sin(a)*radius;
        dummy.rotation.set(rand()*2-1,a,rand()*6.28);
        dummy.scale.setScalar((1.34+rand()*.72)*s);
        dummy.updateMatrix();
        sprays.setMatrixAt(count,dummy.matrix);
        sprays.setColorAt(count++,color.setHSL(.19+rand()*.07,.44,.15+rand()*.29));
      }
    }
  }
  sprays.castShadow = true;
  group.add(sprays);

  // Ground cover follows the verges, leaving the central combat lane clear.
  const blades: number[] = [], tints: number[] = [];
  for (let i=0; i<1900; i++) {
    const x = (i%2 ? 1 : -1)*(2.3+rand()**2*10);
    const z = rand()*18-15;
    if (z>-.96 || blockedInVillage(x,z)) continue;
    for (let j=0; j<8; j++) {
      const a = rand()*Math.PI*2, h=.115+rand()*.38;
      const px=x+rand()*.35, pz=z+rand()*.35;
      blades.push(px,.034,pz,px+.05,.034,pz+.017,px+Math.sin(a)*h*.56,h,pz+Math.cos(a)*h*.56);
      tints.push(.018,.032,.009,.04,.065,.016,.13,.19,.042);
    }
  }
  const grass = new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  grass.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  group.add(new T.Mesh(grass,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  for (const [mat,geometries] of batches) {
    const mesh = new T.Mesh(mergeGeometries(geometries),mat);
    mesh.receiveShadow = true;
    mesh.castShadow = mat!==shadow;
    group.add(mesh);
    for(const geo of geometries) geo.dispose();
  }
  function dispose() {
    const materials = new Set<T.Material>();
    group.traverse(node=>{
      if (node instanceof T.Mesh) {
        node.geometry.dispose();
        materials.add(node.material);
        if (node instanceof T.InstancedMesh) node.dispose();
      }
    });
    materials.forEach(mat=>mat.dispose());
    textures.forEach(t=>t.dispose());
  }
  return {group,stepsGroup,roofGroup,dispose};
}
