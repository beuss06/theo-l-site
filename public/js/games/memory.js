import { addStar, recordScore } from '../app.js';
const EMOJIS=['🍎','🍇','🍌','🍓','🍍','🍉','🥝','🍑'];
export function startMemory(root){
  const wrap=document.createElement('div'); wrap.className='card';
  const grid=document.createElement('div'); grid.style.display='grid'; grid.style.gridTemplateColumns='repeat(4,1fr)'; grid.style.gap='6px';
  let cards=shuffle([...EMOJIS,...EMOJIS]).map((emoji,idx)=>({id:idx,emoji,open:false,done:false}));
  let first=null,second=null,matches=0,moves=0;
  function render(){ grid.innerHTML=''; cards.forEach(c=>{ const b=document.createElement('button'); b.className='btn'; b.style.height='64px'; b.textContent=c.open||c.done?c.emoji:'❓'; b.disabled=c.done; b.addEventListener('click',()=>flip(c.id)); grid.append(b); }); }
  function flip(id){ const c=cards.find(x=>x.id===id); if(!c||c.open||c.done) return; if(second) return; c.open=true; render(); if(!first){ first=c; return; } second=c; moves++; setTimeout(()=>{ if(first.emoji===second.emoji){ first.done=second.done=true; matches++; if(matches===EMOJIS.length){ end(); } } else { first.open=false; second.open=false; } first=second=null; render(); },450); }
  async function end(){ await recordScore('memory',{moves}); wrap.innerHTML=`<p>Bravo ! Tu as retrouvé toutes les paires en ${moves} coups.</p>`; if(moves<=14){ wrap.innerHTML+=`<p>Super efficace ! ⭐ gagnée</p>`; addStar(); } }
  const h=document.createElement('h3'); h.textContent='Mémo emoji'; wrap.append(h,grid); root.append(wrap); render();
}
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
