import { readFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
await MeshoptSimplifier.ready;
import { glb } from './glb.mjs';
const root='D:/Nova pasta/My project (1)/Assets/_Game/Models/';
globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){}})};globalThis.window=globalThis;
for(const [name,height] of [['espada_aventureiro',1.05],['espada_pedraluz',1.15],['montante_guardiao',1.5],['cajado_arcanista',1.7]]){
 let scene;
 if(name.startsWith('cajado')){const b=readFileSync(root+'MageStaff/'+readdirSync(root+'MageStaff').find(n=>n.endsWith('.fbx')));scene=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');}
 else scene=new OBJLoader().parse(readFileSync(root+'Equipment/'+name+'.obj','utf8'));
 scene.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(scene), size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const scale=height/size.y;
 const primitives=[];
 scene.traverse(n=>{if(!n.isMesh)return;const g=n.geometry.clone().applyMatrix4(n.matrixWorld);g.translate(-center.x,-bounds.min.y,-center.z);g.scale(scale,scale,scale);g.translate(0,-height*.23,0);if(!g.attributes.normal)g.computeVertexNormals();if(g.attributes.uv)for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setY(i,1-g.attributes.uv.getY(i));const p=g.attributes.position;primitives.push({material:'item',position:Float32Array.from(p.array),normal:Float32Array.from(g.attributes.normal.array),uv:g.attributes.uv?Float32Array.from(g.attributes.uv.array):new Float32Array(p.count*2),index:g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)});});if(name.startsWith('cajado'))for(const part of primitives){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(part.position,3));g.setAttribute('normal',new THREE.BufferAttribute(part.normal,3));g.setAttribute('uv',new THREE.BufferAttribute(part.uv,2));g.setIndex(new THREE.BufferAttribute(part.index,1));const m=mergeVertices(g);const [ix]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(m.index.array),m.attributes.position.array,3,m.attributes.uv.array,2,[.2,.2],null,24000,.05,['Permissive']);const ids=[...new Set(ix)],map=new Map(ids.map((v,i)=>[v,i]));for(const [key,n] of [['position',3],['normal',3],['uv',2]])part[key]=Float32Array.from(ids.flatMap(i=>Array.from(m.attributes[key].array.slice(i*n,i*n+n))));part.index=Uint32Array.from(ix,i=>map.get(i));}glb(name+'.glb',{primitives});
}
copyFileSync(root+'Equipment/paleta_equipamentos.png','public/assets/textures/paleta_equipamentos.png');
const tex=readdirSync(root+'MageStaff').find(n=>n.endsWith('_BaseColor.png'));execFileSync('ffmpeg',['-y','-loglevel','error','-i',root+'MageStaff/'+tex,'-vf','scale=512:512','public/assets/textures/cajado_arcanista.webp']);
