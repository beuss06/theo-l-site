import { addStar, recordScore } from '../app.js';
const WORDS=[
  ['ba__e','gl','bagle'],
  ['cr__on','ay','crayon'],
  ['pi__ine','sc','piscine'],
  ['ci__re','gu','cigale'],
  ['pe__ale','t','pétale']
];
export function startFrenchWords(root){
  const wrap=document.createElement('div'); wrap.className='card';
  const h=document.createElement('h3'); h.textContent='Mots malins (syllabe manquante)';
  const p=document.createElement('p'); p.className='muted'; p.textContent='Choisis la bonne syllabe pour compléter le mot.';
  let i=0,score=0; const q=document.createElement('p'); q.style.fontSize='1.3rem'; const row=document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.style.flexWrap='wrap';

  function render(){
    if(i>=WORDS.length){
      recordScore('french-words',{correct:score});
      wrap.innerHTML=`<p>Résultat : ${score}/${WORDS.length}</p>`;
      if(score>=4){ wrap.innerHTML+=`<p>Bravo ! ⭐ remportée</p>`; addStar(); }
      return;
    }
    const [mask, syll] = WORDS[i];
    q.textContent = mask.replace('__',' _ ');

    row.innerHTML='';
    const opts = new Set([syll]);
    while(opts.size<3){
      const fake = ['br','tr','cl','ch','dr','pl','cr','gr','pr'][Math.floor(Math.random()*9)];
      opts.add(fake);
    }
    Array.from(opts).sort().forEach(s=>{
      const b=document.createElement('button');
      b.className='btn'; b.textContent=s;
      b.addEventListener('click', ()=>{ if(s===syll) score++; i++; render(); });
      row.append(b);
    });
  }

  wrap.append(h,p,q,row);
  root.append(wrap);
  render();
}
