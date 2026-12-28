// A short walk to the selected landmark. Search only a few metres ahead,
// using the same clearance and step limit as the player, including at seams.
export function nextSteps(from,goal,blocked,floor){
 if(!goal||Math.hypot(from.x-goal.x,from.z-goal.z)<1.3)return [];
 const todo=[],seen=new Set(),step=.77;
 let best;
 function offer(x,z,prev){
  const key=x+','+z;
  if(seen.has(key))return;
  const X=from.x+x*step,Z=from.z+z*step;
  if(prev&&(blocked(X,Z,.24)||blocked((X+prev.x)/2,(Z+prev.z)/2,.24)))return;
  const y=floor(X,Z);
  if(prev&&Math.abs(y-prev.y)>.38)return;
  seen.add(key);
  const cost=prev?prev.cost+1:0,d=Math.hypot(X-goal.x,Z-goal.z);
  todo.push({x:X,z:Z,y,u:x,v:z,d,cost,score:d+cost*.45,prev});
 }
 offer(0,0);
 for(let i=0;todo.length&&i<86;i++){
  let idx=0;
  for(let j=1;j<todo.length;j++)if(todo[j].score<todo[idx].score)idx=j;
  const here=todo.splice(idx,1)[0];
  if(!best||here.d<best.d)best=here;
  if(here.d<.8)break;
  if(here.cost>=12)continue;
  for(const [du,dv] of [[1,0],[-1,0],[0,1],[0,-1]])offer(here.u+du,here.v+dv,here);
 }
 const route=[];
 while(best?.prev){route.unshift(best);best=best.prev}
 return route;
}