import { readFileSync } from 'node:fs';
function decodeGLB(path){
  const buf=readFileSync(path);
  const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
  const jsonLen=dv.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(buf.slice(20,20+jsonLen)));
  // bin chunk starts after json chunk
  const binChunkOffset=20+jsonLen;
  const binLen=dv.getUint32(binChunkOffset,true);
  const bin=buf.slice(binChunkOffset+8, binChunkOffset+8+binLen);
  return {json,bin};
}
function accessorData(json,bin,idx){
  const a=json.accessors[idx];
  const bv=json.bufferViews[a.bufferView];
  const off=(bv.byteOffset||0)+(a.byteOffset||0);
  const compCount={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
  const n=a.count*compCount;
  const dv=new DataView(bin.buffer,bin.byteOffset+off);
  const out=[];
  for(let i=0;i<n;i++){
    // assume float (5126) for anim samplers
    out.push(dv.getFloat32(i*4,true));
  }
  return {data:out,comp:compCount,count:a.count,ctype:a.componentType};
}

// ---- 1. MODEL skeleton: rest transforms of each Bip001 bone ----
const M=decodeGLB('characters_races_barbarian_model.glb');
console.log("=== MODEL barbarian: bone rest transforms (node TRS) ===");
const modelBoneTRS={};
for(const node of M.json.nodes){
  if(node.name && node.name.startsWith('Bip001')){
    modelBoneTRS[node.name]={
      t:node.translation||[0,0,0],
      r:node.rotation||[0,0,0,1],
      s:node.scale||[1,1,1],
    };
  }
}
// print a few key bones
for(const k of ['Bip001','Bip001 Spine','Bip001 L UpperArm','Bip001 L Forearm','Bip001 L Thigh','Bip001 L Calf']){
  const b=modelBoneTRS[k];
  if(b) console.log(`  ${k.padEnd(20)} t=[${b.t.map(v=>v.toFixed(3))}] s=[${b.s.map(v=>v.toFixed(3))}]`);
}

// ---- 2. ANIM glbs: channel path types + node rest TRS + scale tracks ----
for(const f of ['characters_races_anims_idle.glb','characters_races_anims_run.glb','characters_races_anims_attack.glb']){
  const A=decodeGLB(f);
  const anim=A.json.animations[0];
  const pathCount={rotation:0,translation:0,scale:0,weights:0};
  const transBones=new Set(), scaleBones=new Set();
  for(const ch of anim.channels){
    pathCount[ch.target.path]++;
    const bn=A.json.nodes[ch.target.node].name;
    if(ch.target.path==='translation') transBones.add(bn);
    if(ch.target.path==='scale') scaleBones.add(bn);
  }
  console.log(`\n=== ${f} — channels by type ===`);
  console.log(`  rotation=${pathCount.rotation} translation=${pathCount.translation} scale=${pathCount.scale}`);
  console.log(`  bones WITH translation tracks:`, [...transBones]);
  console.log(`  bones WITH scale tracks:`, [...scaleBones].length?[...scaleBones]:'(none)');

  // Compare anim's bone REST transforms vs model's
  let maxTransDelta=0, worstBone='';
  for(const node of A.json.nodes){
    if(node.name && node.name.startsWith('Bip001') && modelBoneTRS[node.name]){
      const at=node.translation||[0,0,0];
      const mt=modelBoneTRS[node.name].t;
      const d=Math.hypot(at[0]-mt[0],at[1]-mt[1],at[2]-mt[2]);
      if(d>maxTransDelta){maxTransDelta=d;worstBone=node.name;}
    }
  }
  console.log(`  MAX bone rest-translation delta vs model: ${maxTransDelta.toFixed(4)} (worst: ${worstBone})`);

  // Sample actual scale-track values if any
  if(scaleBones.size){
    for(const ch of anim.channels){
      if(ch.target.path==='scale'){
        const s=anim.samplers[ch.sampler];
        const out=accessorData(A.json,A.bin,s.output);
        const vals=out.data.slice(0,9).map(v=>v.toFixed(3));
        console.log(`  scale track [${A.json.nodes[ch.target.node].name}] first vals:`,vals);
        break;
      }
    }
  }
}
