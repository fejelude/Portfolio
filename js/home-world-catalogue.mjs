/* Original, model-inspired stylized geometry. No third-party asset downloads.
   The selector and renderer use the same immutable catalogue. */
const records=[
 // id, real reference, world, accent, paint, trim, sky top, horizon, fog, deck, wetness, silhouette, cabin, feature
 ["owl","Aspark Owl","Neon Tokyo","#c6a2ff",0x9b8cae,0x332642,0x090715,0x382040,0x211733,0x17131f,.85,[.82,1.16,1.20,1.02,.98,1.14,1.04,.79],[.60,.72,.69,.57,.40,1.29],"blade"],
 ["tourbillon","Bugatti Tourbillon","Frozen Horizon","#a4defa",0x9fbddb,0x243949,0x101d37,0x557eab,0x576d91,0x34485e,.63,[.91,1.17,1.23,1.08,1.04,1.20,1.09,.92],[.70,.79,.78,.64,.45,1.48],"horseshoe"],
 ["jesko","Koenigsegg Jesko Attack","Solar Wasteland","#ffc184",0xc87636,0x402c20,0x3a2028,0xa7643f,0x885e4c,0x4b3328,.10,[.94,1.22,1.24,.93,.98,1.21,1.14,.91],[.62,.77,.75,.58,.38,1.38],"wing"],
 ["valkyrie","Aston Martin Valkyrie","Emerald Sanctuary","#84e8ba",0x3d886e,0x1c3634,0x082524,0x315a4d,0x315e50,0x1b302b,.42,[.63,1.12,1.20,.77,.68,1.18,1.08,.66],[.43,.54,.54,.43,.25,1.44],"tunnels"],
 ["evija","Lotus Evija","Abyss","#7feee9",0x397c92,0x123240,0x071c32,0x145879,0x16445d,0x12303b,.94,[.99,1.20,1.21,.93,1.01,1.16,1.07,.86],[.61,.74,.71,.55,.39,1.38],"vents"],
 ["f80","Ferrari F80","Crimson Foundry","#ff8298",0xcc3850,0x34202a,0x190c21,0x662039,0x4e2335,0x281d28,.47,[1.10,1.23,1.23,1.10,1.10,1.25,1.18,1.05],[.66,.72,.66,.55,.39,1.40],"visor"],
 ["utopia","Pagani Utopia","Golden Reverie","#efd2a0",0xb99a68,0x3e302e,0x201d2a,0x635038,0x6a5547,0x43342e,.67,[.82,1.13,1.22,1.02,1.06,1.18,1.03,.75],[.53,.72,.77,.64,.41,1.49],"quad"],
 ["w1","McLaren W1","Skyline 2099","#ffad86",0xe77d48,0x3d283d,0x282044,0xa85f73,0x84536f,0x30293f,.40,[.91,1.22,1.22,.93,1.03,1.20,1.08,.85],[.55,.70,.67,.55,.33,1.41],"longtail"],
 ["nevera-r","Rimac Nevera R","Storm Circuit","#d0ed82",0x738c4f,0x24302d,0x131d27,0x394f4b,0x394d47,0x23312e,.88,[.92,1.18,1.23,1.05,1.09,1.23,1.15,.92],[.64,.77,.72,.60,.40,1.44],"split"],
 ["21c","Czinger 21C","Lunar Outpost","#dce7ff",0xabb9c9,0x303548,0x080b1b,0x34394f,0x34394f,0x333744,.12,[.92,1.16,1.24,.79,.75,1.20,1.08,.75],[.33,.41,.42,.38,.25,1.48],"tandem"]
];
export const COLLECTION=Object.freeze(records.map((r,index)=>{
 const [id,name,world,accent,paint,trim,top,horizon,fog,ground,wet,widths,cabin,feature]=r;
 return Object.freeze({id,index,name,world,accent,neon:parseInt(accent.slice(1),16),paint,trim,top,horizon,fog,ground,wet,widths:Object.freeze(widths),cabin:Object.freeze(cabin),feature,poster:'assets/home-world/collectible-'+(index+1)+'.svg'});
}));
export const collectibleAt=i=>COLLECTION[Number.isInteger(i)&&i>=0&&i<COLLECTION.length?i:0];
