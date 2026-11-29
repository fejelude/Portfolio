// Original FEJELUDE road network: a connected avenue and two cross streets,
// raised sidewalks, transport entrances and service plazas. World y=0 is the reflection plane.
export const ROAD={half:11,front:48,back:-65,crossHalf:5.5,extent:150};
export function roadGraph(){
 const nodes=[[-150,48],[0,48],[150,48],[-150,-65],[0,-65],[150,-65],[0,110],[0,-105]];
 return {nodes,edges:[[0,1],[1,2],[3,4],[4,5],[1,4],[1,6],[4,7]]};
}
export function appendUrban(b,quality){
 const {quad,box,beam,tower}=b;
 const flat=(x,z,w,d,y,c,m=6)=>quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],c,m);
 // One planar ground surface; explicit paving and lane geometry have small offsets.
 flat(0,-129,550,610,-.13,0x3a404a,6.1);
 flat(0,2.5,22,215,.0,0x303945,6);
 for(const z of [ROAD.front,ROAD.back])flat(0,z,300,11,.006,0x303945,6);
 for(const sign of [-1,1]){
  const x=sign*12.25;
  // Curb and sidewalk segments stop at intersections.
  for(const [z,d] of [[-8.5,101],[80,51],[-88,30]]){
   box(x,.12,z,2.5,.24,d,0x747988,6.1);
   flat(x,z,1.9,d,.25,0x676e7a,6.1);
   flat(sign*10.65,z,.3,d,.018,0x222b38,6.2);
   // White lane edge; stormwater inlets sit outside the travel lane.
   flat(sign*10.1,z,.13,d,.025,0x9fa9b3,0);
   for(let k=0;k<Math.floor(d/12);k++){
    const q=z-d/2+6+k*12;
    flat(sign*10.65,q,.5,1.1,.035,0x171f28,6.2);
   }
  }
  for(let k=0;k<12;k++){const z=-56+k*8;
   flat(sign*4.8,z,.12,3.1,.026,0xc6b79b,0);
   if(k%3===0){
    const lx=sign*12.4;
    beam([lx,.3,z],[lx,8,z],.24,.24,0x545d6b);
    beam([lx,8,z],[sign*9.2,8,z],.17,.17,0x545d6b);
    box(sign*9.2,7.92,z,1.8,.15,.48,0xe5d5b8,4.1);
   }
  }
  // Ground-level station access attached to each raised civic plaza.
  const x1=sign*23;
  tower(x1,-10,[[0,9,12],[2.5,9,12],[3.1,7.4,10]],0x3c485b,0);
  box(x1,1.45,-3.88,5.8,2.55,.18,0x557a8c,1.3);
  box(x1,3.18,-3.5,8.8,.16,.6,0x91c7db,2.2);
  // Covered stair/vertical access above the plaza, not across the road.
  box(x1,13,-10,3.8,24,4.4,0x414d60,1.2);
  box(x1,25,-10,6.5,.45,8,0x8795a6);
  beam([x1,25,-10],[sign*12,27,-4],2.3,1.3,0x536579);
  for(let k=0;k<(quality===0?2:4);k++){
   const z=29-k*20;
   box(sign*16,1.45,z,2.3,2.8,4,0x455466,1.2);
   box(sign*14.65,2.25,z,.24,.48,3.2,k%2?0xe0b3a2:0x6dcce3,2.2);
  }
 }
 for(let z=-104;z<=105;z+=8){
  if(Math.abs(z-ROAD.front)<9||Math.abs(z-ROAD.back)<9)continue;
  for(const x of [-.24,.24])flat(x,z,.10,4,.025,0xe0ba77,0);
 }
 for(const z of [ROAD.front,ROAD.back]){
  for(let x=-142;x<=142;x+=10)if(Math.abs(x)>15)flat(x,z,3,.14,.025,0xc0c7ce,0);
  for(const s of [-1,1])for(let i=0;i<12;i++)flat(-9.4+i*1.7,z+s*7,.77,2.7,.03,0xc9c8be,0);
 }
 // Commercial arcade: a continuous, lane-facing building frontage at the base of the civic terraces.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const z=35-i*19,facade=side*14.3,h=5.7+(i%3)*1.55,d=12+(i%2)*2.4,x=side*18.0;
  box(x,h*.5,z,6.6,h,d,0x4b5360);
  // Window bays on the real frontage. Dark reveals, glazed rooms, structural mullions.
  box(facade,h*.37,z,.33,h*.64,d*.89,0x344c60,1.1+(i%3)*.1);
  box(facade-side*.21,.14,z,.43,.28,d*.94,0x8c98a2);
  for(const k of [-1,1])box(facade-side*.18,h*.37,z+k*d*.44,.46,h*.74,.45,0x78818b);
  const signColor=[0x4acde8,0xe8b46b,0xca63c8,0x8a9ff0,0x84e3c5][(i+(side>0?2:0))%5];
  box(facade-side*.15,h*.75,z,.40,1.05,d*.84,0x171f30);
  box(facade-side*.38,h*.75,z,.13,.72,d*.77,signColor,2.2);
  // Recessed canopy and a lit underside frame the sheltered sidewalk.
  box(facade-side*.92,h*.56,z,2.3,.24,d*.96,0x394655);
  box(facade-side*1.9,h*.54,z,.16,.12,d*.93,signColor,2.2);
  if(quality>0){
   for(const k of [-1,1])box(facade-side*.1,h*.13,z+k*d*.27,.25,1.28,.92,0x94a0ab);
   box(x,h+.48,z,3.2,.9,3.9,0x65717e);
   for(const k of [-1,0,1])box(x,h+.99,z+k*.9,2.8,.16,.35,0x374653);
  }
 }
 // Pedestrian safety islands and tactile boarding ramps outside both lanes.
 for(const z of [ROAD.front,ROAD.back])for(const s of [-1,1]){
  box(s*14,.16,z,3,.32,5,0x727a83,6.1);
  box(s*14,.34,z,2,.06,1.1,0xd6b776,0);
 }
}
