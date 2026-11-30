import {BASES,C,dist,walkable,type MapId,type Vec} from '../shared/config';

// Keep every drop reachable, spaced apart and outside each team's spawn area.
export function pickupPosition(map:MapId,occupied:Vec[],random:()=>number=Math.random,quadrant?:number):Vec{
 const halfX=C.width/2-2.5,halfZ=C.height/2-2.5;
 const minX=quadrant===undefined||quadrant%2===0?-halfX:0,maxX=quadrant===undefined||quadrant%2===1?halfX:0;
 const minZ=quadrant===undefined||quadrant<2?-halfZ:0,maxZ=quadrant===undefined||quadrant>=2?halfZ:0;
 const valid=(p:Vec)=>walkable(p,2.3,map)&&BASES.every(b=>dist(b,p)>=5.5)&&occupied.every(v=>dist(v,p)>=4);
 for(let n=0;n<256;n++){const p={x:minX+random()*(maxX-minX),z:minZ+random()*(maxZ-minZ)};if(valid(p))return p;}
 // Bounded fallback for unlucky draws or a constant random source.
 for(let x=minX+.5;x<maxX;x+=2)for(let z=minZ+.5;z<maxZ;z+=2){const p={x,z};if(valid(p))return p;}
 throw new Error('No accessible pickup spawn position');
}
