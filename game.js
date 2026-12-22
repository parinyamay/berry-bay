const C=campaign,$=q=>document.querySelector(q),grid=$('#grid'),hint=$('#hint'),modal=$('aside')
document.title=C.name
document.body.style.cssText='--bay:url('+C.background+');--tile:'+C.tile
let s={board:C.board.slice(),coins:125,energy:C.capacity,time:Date.now(),points:0,claimed:0,orders:[0,1,2],next:3,sound:true,haptic:false}
try{Object.assign(s,JSON.parse(localStorage.getItem(C.id)))}catch{}
const board=s.board,save=()=>{try{localStorage.setItem(C.id,JSON.stringify(s))}catch{}}
const pic=(id,cls='')=>'<img class="'+cls+'" src="'+C.art+id+'.png" alt="'+(C.names[id]||'')+'">'
const icon=n=>'<svg viewBox="0 0 50 50"><path stroke="#803c16" stroke-width="5" stroke-linejoin="round" fill="'+['#ffce19','#ffdf35','#51def6','#fe7871'][n]+'" d="'+['M21 4H40L29 20H42L15 47L21 29H8Z','M25 3L32 17L47 19L36 30L39 45L25 38L11 45L14 30L3 19L18 17Z','M25 11Q14 4 4 8V39Q15 36 25 43Q35 36 46 39V8Q36 4 25 11V42','M5 23L25 5L45 23H40V44H30V30H20V44H10V23Z'][n]+'"/><path d="'+['M24 8L14 25','M24 11L20 21L11 22','M10 15L19 17M31 17L40 15M10 23L19 25M31 25L40 23','M14 21L25 11'][n]+'" stroke="#fffad1" stroke-width="4" stroke-linecap="round"/></svg>'
const coin='<i>$</i>',next=id=>C.chains.find(a=>a.includes(id))?.[C.chains.find(a=>a.includes(id)).indexOf(id)+1]
let ac,sel=-1,drag
function tone(f=550){
 if(s.haptic)navigator.vibrate?.(15)
 if(!s.sound||!window.AudioContext)return
 ac??=new AudioContext()
 let o=ac.createOscillator(),g=ac.createGain()
 o.connect(g).connect(ac.destination);o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*1.5,ac.currentTime+.12)
 g.gain.value=.07;g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.2);o.start();o.stop(ac.currentTime+.21)
}
function burst(el,label,target){
 let r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=target?.getBoundingClientRect()
 for(let i=0;i<15;i++){
 let e=document.createElement('em'),a=i*2.4
 e.style.cssText='left:'+x+'px;top:'+y+'px'
 if(i)e.style.cssText+=';width:10px;height:10px;border-radius:50%;background:'+(i%2?'gold':'white')
 else e.textContent=label
 document.body.append(e)
 let dx=i?Math.cos(a)*64:-20,dy=i?Math.sin(a)*64:-65
 e.animate([{transform:'scale(.5)'},{transform:'translate('+dx+'px,'+dy+'px)',offset:.55},{transform:'translate('+(t?t.x+t.width/2-x:dx)+'px,'+(t?t.y-y:dy-30)+'px)',opacity:0}],{duration:850}).onfinish=()=>e.remove()
 }
}
function hud(){
 $('header').innerHTML='<button onclick="rewards()">'+icon(1)+s.points+'</button><button onclick="energy()">'+icon(0)+s.energy+'<b>+</b></button><button onclick="shop()">'+coin+s.coins+'</button>'
}
function indices(items){
 let copy=board.slice()
 return items.map(v=>{let k=copy.indexOf(v);copy[k]=null;return k})
}
function draw(pop=-1){
 save();hud()
 $('section').innerHTML=s.orders.map((n,j)=>{
 let [p,items,c]=C.orders[n]
 return '<button class="order" onclick="order('+j+')">'+pic(12+p,'face')+'<div class="want">'+items.map(v=>pic(v)).join('')+'</div>'+(indices(items).includes(-1)?coin+' '+c:'<span class="green">Serve</span>')+'</button>'
 }).join('')
 grid.innerHTML=board.map((v,i)=>'<button data-index="'+i+'" aria-label="'+(C.names[v]||'Empty')+'">'+(v==null?'':pic(v)+(v===10?icon(0):''))+'</button>').join('')
 if(pop>=0)grid.children[pop].firstChild.animate([{transform:'scale(.55, .8)'},{transform:'scale(1.22,.85)'},{transform:'scale(.92,1.14)'},{transform:'scale(1)'}],350)
 select(-1)
}
function select(k){
 sel=k
 let v=board[k]
 Array.from(grid.children).forEach((e,i)=>e.classList.toggle('lit',k>=0&&(i===k||board[i]===v&&next(v)!=null)))
 const stuck=k<0&&!hasPair()
 hint.disabled=!stuck
 hint.classList.toggle('offer',stuck)
 hint.textContent=stuck?(board.includes(null)?'No matches • Get ingredients':'Board full • Make room'):k<0?'Drag matching treats together':C.names[v]+(next(v)!=null?'  →  '+C.names[next(v)]:'  •  Top tier')
}
function hasPair(){
 return board.some((v,i)=>next(v)!=null&&board.indexOf(v)<i)
}
function emptySlots(){return board.flatMap((v,i)=>v==null?[i]:[])}
function supplies(){
 const free=emptySlots().length
 if(!free)return show('Make room','Serve an order or tap a treat twice to sell it for 2 coins.')
 const rows=Object.entries(C.packPrices).map(([n,c])=>{
 const option=(price,energy)=>'<button class="green" '+(free<n||price>(energy?s.energy:s.coins)?'disabled':'')+' onclick="stock('+n+','+energy+')">'+(energy?icon(0):coin)+' '+price+'</button>'
 return '<div class="pack">×'+n+option(+n,true)+option(c,false)+'</div>'
 }).join('')
 show('Fresh ingredients',pic(10,'big')+'<p>'+free+' spaces • Choose how to pay</p>'+rows+(!s.energy?'<p>Free energy every '+C.seconds+'s</p>':''))
}
async function stock(n,useEnergy){
 const slots=emptySlots().slice(0,n),key=useEnergy?'energy':'coins'
 const price=useEnergy?n:C.packPrices[n]
 if(modal.hidden||!C.packPrices[n]||slots.length!==n||s[key]<price)return
 if(useEnergy&&s.energy===C.capacity)s.time=Date.now()
 s[key]-=price
 const bases=C.chains.map(chain=>chain[0])
 let fruit=bases.find(v=>board.includes(v))??bases[0]
 slots.forEach((i,k)=>{
  if(k%2===0&&(k||hasPair()))fruit=bases[Math.floor(Math.random()*bases.length)]
  board[i]=fruit
 })
 closePanel();draw()
 const main=$('main'),basket=grid.children[board.indexOf(10)].firstChild
 if(!basket||matchMedia('(prefers-reduced-motion: reduce)').matches){tone(510);return}
 main.inert=true
 const origin=basket.getBoundingClientRect()
 const targets=slots.map(i=>grid.children[i].firstChild)
 targets.forEach(img=>img.style.visibility='hidden')
 try{
  await Promise.allSettled(targets.map(async(img,k)=>{
   const rect=img.getBoundingClientRect()
   const dx=rect.x-origin.x,dy=rect.y-origin.y
   const copy=img.cloneNode()
   copy.className='moving'
   Object.assign(copy.style,{visibility:'visible',left:origin.x+'px',top:origin.y+'px',width:origin.width+'px',height:origin.height+'px'})
   document.body.append(copy)
   const delay=k*180
   basket.animate([{transform:'scale(1)'},{transform:'scale(1.13,.84)'},{transform:'scale(.93,1.14)'},{transform:'scale(1)'}],{duration:175,delay})
   const frames=Array.from({length:31},(_,i)=>{
    const t=i/30,u=t*t*(3-2*t)
    const arc=4*t*(1-t)*(rect.height*1.25+Math.abs(dy)*.18)
    const scale=Math.min(1,t*5)*(.96+.24*Math.sin(Math.PI*t))
    return {transform:'translate('+dx*u+'px,'+(dy*u-arc)+'px) rotate('+(dx<0?-1:1)*24*Math.sin(Math.PI*t)+'deg) scale('+scale+')'}
   })
   try{
    await copy.animate(frames,{delay:delay+45,duration:490,fill:'both'}).finished
   }finally{copy.remove();img.style.visibility='visible'}
   tone(460+k*80)
   await img.animate(['scale(1.17,.78)','translateY(-13%) scale(.92,1.1)','scale(1.04,.96)','scale(1)'].map(transform=>({transform})),190).finished
  }))
 }finally{
  targets.forEach(img=>img.style.visibility='visible')
  main.inert=false
 }
}
async function fuse(i,j,start){
 const main=$('main')
 main.inert=true
 const a=grid.children[i].firstChild,b=grid.children[j].firstChild
 for(const img of [a,b])img.getAnimations().forEach(anim=>anim.finish())
 const from=a.getBoundingClientRect(),to=b.getBoundingClientRect()
 const angle=Math.atan2(from.y-to.y,from.x-to.x)
 const radius=to.width*.51
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?60:240
 const pieces=[a,b].map((img,n)=>{
  const rect=n?to:start||from
  const copy=img.cloneNode()
  copy.className='moving'
  const dir=n?-1:1
  const pose=(x,y,k,r=0)=>'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+k+')'
  Object.assign(copy.style,{left:to.x+'px',top:to.y+'px',width:to.width+'px',height:to.height+'px',visibility:'visible'})
  document.body.append(copy)
  img.style.visibility='hidden'
  const anim=copy.animate([
   {transform:pose(rect.x-to.x+(rect.width-to.width)/2,rect.y-to.y+(rect.height-to.height)/2,rect.width/to.width),easing:'cubic-bezier(.2,.7,.3,1)'},
   {transform:pose(dir*radius*Math.cos(angle),dir*radius*Math.sin(angle),.92,dir*10),offset:.52,easing:'cubic-bezier(.55,0,.9,.5)'},
   {transform:pose(0,0,.5)}
  ],{duration,fill:'forwards'})
  return {copy,anim}
 })
 await Promise.allSettled(pieces.map(p=>p.anim.finished))
 pieces.forEach(p=>p.copy.remove())
 draw()
 main.inert=false
 grid.children[j].firstChild.animate(['scale(.38,.28)','scale(1.23,1.1)','scale(.91,1.08)','scale(1.04,.97)','scale(1)'].map(transform=>({transform,easing:'ease-out'})),duration*1.35)
 tone(800);burst(grid.children[j],'+'+C.mergeCoins,$('header').lastChild)
}
function move(i,j,start){
 let v=board[i]
 if(board[j]===10)return select(-1)
 if(v===board[j]&&next(v)!=null){
 board[j]=next(v);board[i]=null;s.coins+=C.mergeCoins;save()
 return fuse(i,j,start)
 }else{[board[i],board[j]]=[board[j],v];draw();tone(300)}
}
grid.onpointerdown=e=>{
 let cell=e.target.closest('button');if(!cell||drag)return
 let i=+cell.dataset.index
 drag={i,x:e.clientX,y:e.clientY,prev:sel,id:e.pointerId}
 grid.setPointerCapture(e.pointerId)
 if(board[i]!=null&&board[i]!==10)select(i)
}
function cellAt(e){
 const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-index]')
 return cell && grid.contains(cell) ? Number(cell.dataset.index) : -1
}
function lift(e){
 const {i,x,y}=drag,dx=e.clientX-x,dy=e.clientY-y
 if(board[i]==null||board[i]===10)return
 if(!drag.sprite){
  if(Math.hypot(dx,dy)<5)return
  const source=grid.children[i].firstChild
  source.getAnimations().forEach(animation=>animation.finish())
  const rect=source.getBoundingClientRect()
  const sprite=source.cloneNode()
  sprite.className='moving'
  sprite.setAttribute('aria-hidden','true')
  Object.assign(sprite.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'})
  document.body.append(sprite)
  source.style.visibility='hidden'
  Object.assign(drag,{source,sprite})
 }
 drag.sprite.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale(1.18)'
 const j=cellAt(e)
 drag.target?.classList.remove('target')
 drag.target=j>=0&&j!==i&&board[i]===board[j]&&next(board[i])!=null?grid.children[j]:null
 drag.target?.classList.add('target')
}
function clearDrag(){
 drag.sprite?.remove()
 if(drag.source)drag.source.style.visibility=''
 drag.target?.classList.remove('target')
 drag=null
}
grid.onpointermove=e=>{
 if(drag?.id===e.pointerId)lift(e)
}
grid.onpointercancel=grid.onlostpointercapture=e=>{
 if(drag?.id!==e.pointerId)return
 clearDrag()
 select(-1)
}
grid.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 lift(e)
 const {i,prev,sprite}=drag,j=cellAt(e)
 const start=sprite?.getBoundingClientRect()
 clearDrag()
 if(sprite)return j>=0&&j!==i?move(i,j,start):select(-1)
 if(board[i]===10)return supplies()
 if(prev>=0&&prev!==i)return move(prev,i)
 if(board[i]==null)return select(-1)
 if(prev===i)return show(C.names[i===-1?0:board[i]],pic(board[i],'big')+'<br>'+btn('Sell for 2','sell('+i+')'))
 select(i)
}
function sell(i){board[i]=null;s.coins+=2;closePanel();draw()}
const btn=(label,action)=>'<button class="green" onclick="'+action+'">'+label+'</button>'
function show(title,body){
 modal.hidden=false;$('article').innerHTML='<h2>'+title+'</h2>'+body+'<br>'+btn('Back','closePanel()');tone()
}
function closePanel(){modal.hidden=true;select(-1)}
modal.onclick=e=>{if(e.target===modal)closePanel()}
async function fly(html,source,target,delay,side,reward=false){
 const a=source.getBoundingClientRect(),b=target.getBoundingClientRect()
 const x=a.left+a.width/2,y=a.top+a.height/2
 const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
 const token=document.createElement('div')
 token.className='flight'
 token.innerHTML=html
 Object.assign(token.style,{left:x+'px',top:y+'px',height:a.height+'px'})
 document.body.append(token)
 const frame=(u,v,k)=>({transform:'translate(-50%,-50%) translate('+u+'px,'+v+'px) scale('+k+')'})
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 try{
 await token.animate([frame(0,0,reward?.1:1),{...frame(side*23,-24,1.22),offset:.26},frame(dx*.52+side*24,dy*.5-34,1),{...frame(dx,dy,.42),opacity:.3}],{duration:reduced?50:530,delay:reduced?0:delay,fill:'both',easing:'ease-in-out'}).finished
 }finally{token.remove()}
}
async function order(j){
 if($('main').inert||drag)return
 let [p,items,c,points]=C.orders[s.orders[j]],ids=indices(items)
 if(ids.includes(-1))return show(C.people[p]+'’s order',pic(p+12,'big')+'<p>'+items.map(v=>C.names[v]).join(' + ')+'</p>'+coin+' '+c+' • '+points+' points<br>'+btn('Recipes','book()'))
 let old=s.points
 ids.forEach(i=>board[i]=null);s.coins+=c;s.points+=points;s.orders[j]=s.next++%C.orders.length
 save()
 const main=$('main'),face=$('section').children[j].querySelector('.face')
 main.inert=true
 try{
  tone(460)
  await Promise.all(ids.map((i,k)=>{
   const img=grid.children[i].firstChild
   img.style.visibility='hidden'
   return fly(pic(items[k]),img,face,k*105,i%6<3?1:-1)
  }))
  face.animate([{transform:'scale(1)'},{transform:'translateY(-9px) scale(1.13)'},{transform:'scale(1)'}],350)
  tone(720)
  await Promise.all([fly(coin+' +'+c,face,$('header i'),0,1,true),fly(icon(1)+' +'+points,face,$('header svg'),0,-1,true)])
 }finally{
  draw();main.inert=false
 }
 tone(970)
 for(const el of [$('header').firstChild,$('header').lastChild])el.animate([{transform:'scale(1)'},{transform:'scale(1.17)'},{transform:'scale(1)'}],320)
 if(C.milestones.some(m=>m>old&&m<=s.points))show('Chest unlocked!',pic(11,'big')+'<br>'+btn('Rewards','rewards()'))
}
function rewards(){
 let m=C.milestones[s.claimed]
 show('Bay rewards',pic(11,'big')+'<p>'+s.points+' loyalty points</p>'+(m==null?'All chests collected':s.points>=m?btn('Claim '+C.bonus+' coins','claim()'):'Next chest at '+m+' points'))
}
function claim(){
 if(!(s.points>=C.milestones[s.claimed]))return
 s.claimed++;s.coins+=C.bonus;draw();closePanel();burst($('footer img'),'+'+C.bonus,$('header').lastChild);tone(990)
}
function energy(){show('Energy',pic(10,'big')+'<p>Tap the basket for fruit. Each tap costs 1 energy. Recover 1 every '+C.seconds+' seconds.</p>'+btn('Refill • '+C.refillCost+' coins','refill()'))}
function refill(){
 if(s.energy>=C.capacity)return show('Energy full','Tap the basket to play.')
 if(s.coins<C.refillCost)return shop()
 s.energy=C.capacity;s.coins-=C.refillCost;closePanel();draw()
}
function shop(){show('Coins','Merge treats and serve orders to earn coins. Tap a treat twice to sell it.<br>'+btn('Energy','energy()'))}
function book(){show('Recipe book','Tap the basket for fruit. Drag two matching items together.'+C.chains.map(a=>'<p>'+a.map(v=>pic(v)).join('')+'</p>').join('')+'Tap Serve to deliver an order.')}
function settings(){show(C.name,btn('Sound '+(s.sound?'on':'off'),'s.sound=!s.sound;save();settings()')+btn('Haptics '+(s.haptic?'on':'off'),'s.haptic=!s.haptic;save();settings()')+'<p>Haptics require a supported device.</p>')}
$('footer').innerHTML='<button onclick="book()">'+icon(2)+'Recipes</button><button onclick="rewards()">'+pic(11)+'Rewards</button><button onclick="settings()">'+icon(3)+'Home</button>'
setInterval(()=>{
 if($('main').inert)return
 let n=Math.floor((Date.now()-s.time)/(C.seconds*1000))
 if(n>0&&s.energy<C.capacity){s.energy=Math.min(C.capacity,s.energy+n);s.time+=n*C.seconds*1000;hud();save()}
},1000)
draw()
