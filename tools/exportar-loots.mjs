import { lootModel } from '../src/entities/item-models.ts';
import { glb } from './glb.mjs';
for(const id of ['sling_part','moss_shard','thorn_antler','vine_fiber','bark_plate','sap_drop','spore_flask','wolf_pelt','white_pelt','pulse_crystal','guardian_heartwood']){
 const object=lootModel(id);object.updateMatrixWorld(true);const primitives=[];
 object.traverse(n=>{if(!n.isMesh)return;const g=n.geometry.clone().applyMatrix4(n.matrixWorld),p=g.attributes.position;primitives.push({material:id,color:g.attributes.color ? Float32Array.from(g.attributes.color.array) : undefined,position:Float32Array.from(p.array),normal:Float32Array.from(g.attributes.normal.array),uv:g.attributes.uv?Float32Array.from(g.attributes.uv.array):new Float32Array(p.count*2),index:g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)});});glb('loot_'+id+'.glb',{primitives});
}
