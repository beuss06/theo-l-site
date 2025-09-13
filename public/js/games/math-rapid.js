import { addStar, recordScore } from '../app.js';
export function startMathRapid(root, max=20){
  const wrap = document.createElement('div');
  wrap.className = 'card';
  let time = 60, score = 0, a=0,b=0,op='+';
  const h = document.createElement('h3'); h.textContent = `Calcul éclair — 60 s (≤ ${max})`;
  const info = document.createElement('p'); info.className = 'muted';
  const q = document.createElement('p'); q.style.fontSize = '1.3rem';
  const input = document.createElement('input'); input.type = 'number'; input.inputMode='numeric';
  const btn = document.createElement('button'); btn.className='btn primary'; btn.textContent='OK';
  function next(){ a=Math.floor(Math.random()*(max+1)); b=Math.floor(Math.random()*(max+1)); op=Math.random()<.5?'+':'-'; if(op==='-'&&b>a)[a,b]=[b,a]; q.textContent=`${a} ${op} ${b} = ?`; input.value=''; input.focus(); }
  function expect(){ return op==='+' ? (a+b) : (a-b); }
  const t=setInterval(()=>{ time--; info.textContent=`⏱️ ${time}s • Score : ${score}`; if(time<=0){ clearInterval(t); end(); } },1000);
  btn.addEventListener('click', ()=>{ const v=Number(input.value); if(v===expect()) score++; next(); });
  async function end(){ wrap.innerHTML=`<p>Temps écoulé ! Score : ${score}</p>`; await recordScore('math-rapid', { score }); if(score>=12){ wrap.innerHTML+=`<p>Excellent ! ⭐ remportée</p>`; addStar(); } else wrap.innerHTML+=`<p>Réessaie pour gagner une étoile !</p>`; }
  wrap.append(h,info,q,input,btn); root.append(wrap); next();
}
