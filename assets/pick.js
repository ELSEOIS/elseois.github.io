export function pick(pool, recent, old=[], random=Math.random){
 const chosen=[]
 for(const current of [false,true])for(const fresh of [false,true]){
  const group=pool.filter(id=>old.includes(id)===current&&recent.includes(id)===fresh)
  while(chosen.length<2&&group.length)chosen.push(group.splice(Math.floor(random()*group.length),1)[0])
 }
 return chosen
}
