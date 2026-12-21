const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
function choose(selector,fn,initial=0){
 const buttons=all(selector)
 function show(i){i=(i+buttons.length)%buttons.length; buttons.forEach((b,k)=>b.setAttribute('aria-pressed',i===k));fn(i,buttons[i])}
 buttons.forEach((b,i)=>b.onclick=()=>show(i));show(initial);return show
}
const prints=all('.prints button')
const selectPrint=choose('.choices button',i=>{
 prints.forEach((b,k)=>{
   b.dataset.depth=(k-i+3)%3
   b.inert=k!==i
 })
})
let step=0
const tour=choose('#steps button',(i,b)=>{
 step=i;$('.display img').src='assets/'+['camera','shelf','album','map'][i]+'.png'
 const image=$('.display img')
 image.dataset.zhAlt=b.querySelector('[lang="zh-Hant"]').textContent
 image.dataset.enAlt=b.querySelector('[lang="en"]').textContent
 image.alt=b.innerText
 all('.captions p').forEach((p,k)=>p.style.visibility=i===k?'visible':'hidden')
})
const modal=$('dialog')
document.addEventListener('click',e=>{
 const target=e.target.closest('.zoom')
 if(target){const pic=target.querySelector('img');$('dialog img').src=pic.src;$('dialog img').alt=pic.alt;modal.showModal()}
})
modal.onclick=()=>modal.close()
const stage=$('.stage'), sheet=$('.print'), frame=$('.frame'), photo=$('.frame img')
const intro=$('.intro'), shade=$('.shade'), legend=$('.legend')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
let geom,scheduled=false,last=-1

// Only recalculate dimensions when the stable viewport changes, not as Safari hides its toolbar.
function measure(){
 const w=stage.clientWidth, h=stage.clientHeight
 if(!w || !h || (geom?.w===w && geom.h===h))return
 const edge=Math.min(19,w*.025,h*.024), foot=Math.min(74,Math.max(45,w*.06),h*.13)
 const width=Math.min(w*.85-2*edge,(h*.81-edge-foot)*4/3,970)
 const x=(w-width)/2-edge, y=(h-width*.75-foot-edge)/2
 const [px,py]=getComputedStyle(photo).objectPosition.split(' ').map(v=>parseFloat(v)/100)
 const full=Math.max(w,h*4/3)
 geom={w,h,x,y,edge,foot,width,px,py,full}
 photo.style.width=full+'px'
 photo.style.height=full*.75+'px'
 Object.assign(legend.style,{left:x+edge+'px',bottom:y+'px',width:width+'px',height:foot+'px'})
 last=-1
 paint()
}

function paint(){
 scheduled=false
 const {w,h,x,y,edge,foot,width,px,py,full}=geom
 const p=clamp(scrollY/(h*.87-1)), t=reduced.matches?Number(p>.52):ease(p)
 if(t===last)return
 last=t
 // The frame clips a single photo. Cancel its unequal scales so the mountain stays 4:3.
 const fw=w+(width-w)*t, fh=h+(width*.75-h)*t
 const sx=fw/w, sy=fh/h, cover=Math.max(fw,fh*4/3)
 sheet.style.transform='matrix('+(1-2*x*t/w)+',0,0,'+(1-2*y*t/h)+','+x*t+','+y*t+')'
 frame.style.transform='matrix('+sx+',0,0,'+sy+','+(x+edge)*t+','+(y+edge)*t+')'
 photo.style.transform='matrix('+cover/(full*sx)+',0,0,'+cover/(full*sy)+','+(fw-cover)*px/sx+','+(fh-cover*.75)*py/sy+')'
 intro.style.opacity=shade.style.opacity=1-ease(clamp(t*2.6))
 if(intro.inert!==(t>.38))intro.inert=t>.38
 const ready=ease(clamp((t-.68)/.32))
 legend.style.opacity=ready
 if(ready)legend.style.transform='translateY('+((y+foot/2)*(1-t))+'px)'
}
measure()
new ResizeObserver(measure).observe(stage)
function schedule(){
 if(!scheduled){scheduled=true;requestAnimationFrame(paint)}
}
new IntersectionObserver(([entry])=>{
 if(entry.isIntersecting)addEventListener('scroll',schedule,{passive:true})
 else removeEventListener('scroll',schedule)
 schedule()
}).observe(stage)
reduced.addEventListener('change',schedule)
addEventListener('pageshow',schedule)
$('.ink').addEventListener('click',()=>{
 if(!reduced.matches) $('.frame').animate([{opacity:1},{opacity:.36,offset:.17},{opacity:1}],{duration:340})
})
function swipe(node,change){
 let start
 node.addEventListener('pointerdown',e=>{if(e.isPrimary)start=[e.clientX,e.clientY]})
 node.addEventListener('pointercancel',()=>start=null)
 node.addEventListener('pointerup',e=>{
  if(!start)return
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null
  if(Math.abs(dx)>Math.max(32,Math.abs(dy)*1.4)){
   node.addEventListener('click',stop,{capture:true,once:true})
   function stop(ev){ev.stopPropagation()}
   setTimeout(()=>node.removeEventListener('click',stop,true),350)
   change(dx<0?1:-1)
  }
 })
 node.ondragstart=()=>false
}
swipe($('.prints'),delta=>selectPrint(prints.findIndex(b=>!b.inert)+delta))
$('.display .phone').style.touchAction='pan-y'
swipe($('.display .phone'),delta=>tour(step+delta))
