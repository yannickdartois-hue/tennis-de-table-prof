/* =====================================================================
   prof-tables.js — Tables de la SCE du jour (parcours GAREEPS 2026) — 26/12/2026
   À partir de l'appel : tables de 4, complétées par des tables de 3 quand l'effectif ne tombe pas juste.
   - niveau : classement ATP du début de séance. Élève sans match ATP (1re SCE : toute la classe) : « fort » ou
     « débutant » touché par le professeur, moyen sinon ;
   - les inaptes de l'appel marquent, d'abord aux tables de 3 (chaque joueur retrouve son observateur) ;
   - on évite de remettre les mêmes élèves à une table de 3 d'une SCE à l'autre ;
   - échange en touchant deux noms, affichage en grand, envoi aux téléphones par le QR du jour (tb, G26.versQR).
   Données : DB.compo['classe|séance'] = {sce, t:[[noms]…], d:{index de table:marqueur}, ts} ;
             DB.niv['classe|élève'] = 1 (fort) ou 3 (débutant).
   Tout reste sur l'appareil du professeur ; le niveau n'est ni affiché en grand ni envoyé aux téléphones.
   ===================================================================== */
(function(){
'use strict';
/* ---------- Calcul (sans affichage, testé à part) ---------- */
// n joueurs → [tables de 4, tables de 3, élèves en trop]. Jamais plus de 3 tables de 3 ; 5 joueurs = une table de 4 et un élève en trop.
function tailles(n){if(n<3)return [0,0,n];const b=(4-n%4)%4;return 3*b<=n?[(n-3*b)/4,b,0]:[1,0,n-4]}
// Joueurs déjà triés par niveau → tables. fois3(nom) = nombre de SCE où l'élève était déjà à 3 : on met à 3 ceux qui l'ont le moins été.
function ranger(L,fois3){
  const [a,b]=tailles(L.length),nt=a+b;if(!nt)return [];
  const som=[0],cas=[];L.forEach((n,i)=>som.push(som[i]+(fois3?fois3(n):0)));
  (function rec(k,i,r3,cout,q){if(k===nt){cas.push([cout,q]);return}
    if(r3<nt-k)rec(k+1,i+4,r3,cout,q.concat(4));if(r3>0)rec(k+1,i+3,r3-1,cout+som[i+3]-som[i],q.concat(3))})(0,0,b,0,[]);
  const min=Math.min(...cas.map(x=>x[0])),ok=cas.filter(x=>x[0]===min),q=ok[Math.floor(Math.random()*ok.length)][1];
  let i=0;return q.map(n=>L.slice(i,i+=n));
}
// Un marqueur par table, d'abord aux tables de 3
function marqueurs(t,D){const d={},o=t.map((J,i)=>i).filter(i=>t[i].length).sort((x,y)=>t[x].length-t[y].length||x-y);D.slice(0,o.length).forEach((n,k)=>d[o[k]]=n);return d}
// L'appel a changé : on retire les partis et on place les arrivés en déplaçant le moins d'élèves possible. Les numéros de table ne changent pas.
// marq(k) : la table k a un marqueur ; on y ajoute un joueur en dernier (à 3 avec un marqueur, chaque joueur a son observateur)
function ajuster(t0,P,marq){
  const ici=new Set(P),t=t0.map(J=>J.filter(n=>ici.has(n))),la=new Set(t.flat()),A=P.filter(n=>!la.has(n));
  const pres=(k,nb)=>{let b=-1;t.forEach((J,i)=>{if(i!==k&&J.length===nb&&(b<0||Math.abs(i-k)<Math.abs(b-k)))b=i});return b};
  while(A.length){let k=t.findIndex(J=>J.length&&J.length<3);if(k<0)k=t.findIndex((J,i)=>J.length===3&&!(marq&&marq(i)));if(k<0)k=t.findIndex(J=>J.length===3);if(k<0)break;t[k].push(A.shift())}
  if(A.length){const N=ranger(A);const pris=N.flat().length;if(pris<A.length)N.push(A.slice(pris));N.forEach(J=>{const k=t.findIndex(x=>!x.length);if(k<0)t.push(J.slice());else t[k]=J.slice()})}
  // tables de 1 ou 2 : on les réunit, sinon on prend un joueur à la table de 4 la plus proche, sinon on complète des tables de 3
  const petit=x=>x.length>0&&x.length<3;
  for(let g=0;g<60;g++){const k=t.findIndex(petit);if(k<0)break;const J=t[k],z=t.findIndex((x,i)=>i!==k&&petit(x)),z3=pres(k,3),z4=pres(k,4);
    if(z>=0){const [de,vers]=t[z].length>J.length?[J,t[z]]:[t[z],J];vers.push(...de.splice(0));continue}
    if(J.length===1&&z3>=0)t[z3].push(J.pop());else if(P.length<6)break;else if(z4>=0)J.push(t[z4].pop());else if(z3>=0)t[z3].push(J.pop());else break}
  while(t.length&&!t[t.length-1].length)t.pop();
  return t;
}

if(typeof document==='undefined'){module.exports={tailles,ranger,marqueurs,ajuster};return}

/* ---------- Données de la classe ---------- */
const classeL=()=>Object.keys(DB.classesL).find(x=>norm(x)===norm(DB.classe));
const cle=(c,x)=>norm(c)+'|'+(typeof x==='number'?x:norm(x));
const compoDe=(c,s)=>(DB.compo||{})[cle(c,+s)]||null;
const seance=()=>Math.floor(+DB.seance||1);
// Appel de la séance : J joueurs, D inaptes, A absents ; fait = un appel est enregistré, ou au moins un absent ou inapte est connu
function etat(c,s){
  const J=[],D=[],A=[];((DB.classesL[c]||{}).eleves||[]).forEach(n=>{const k=cleEleve(c,n);let x=apStatut(c,String(s),k,null).s||'';
    if(!x){const r=DB.rec[k+'|'+s];if(r&&r.disp)x='i'}(x==='a'?A:x==='i'?D:J).push(n)});
  return {J,D,A,fait:!!apRec(c,String(s))||A.length+D.length>0};
}
const points=(c,s)=>window.ATPP?ATPP.classement(c,s).depart:{};
const niv=(c,n)=>(DB.niv||{})[cle(c,n)]||2;
function parNiveau(c,s,L){
  const D=points(c,s),q={},cl=L.filter(n=>+D[n]).map(n=>[n,+D[n],Math.random()]).sort((a,b)=>b[1]-a[1]||a[2]-b[2]);
  cl.forEach(([n],i)=>q[n]=(i+.5)/cl.length);
  L.forEach(n=>{if(q[n]==null)q[n]=[0,1/6,.5,5/6][niv(c,n)]+(Math.random()-.5)/4});
  return L.slice().sort((a,b)=>q[a]-q[b]);
}
function fois3(c,s){
  const V=new Set(),r={};G6P.tablesClasse(c).forEach(t=>{if(t.seance<s&&t.joueurs.length===3)t.joueurs.forEach(n=>V.add(norm(n)+'|'+t.sce))});
  Object.entries(DB.compo||{}).forEach(([k,x])=>{const i=k.lastIndexOf('|');if(k.slice(0,i)===norm(c)&&+k.slice(i+1)<s)x.t.forEach(J=>{if(J.length===3)J.forEach(n=>V.add(norm(n)+'|'+x.sce))})});
  V.forEach(v=>{const n=v.slice(0,v.lastIndexOf('|'));r[n]=(r[n]||0)+1});return n=>r[norm(n)]||0;
}
function sceProposee(c,s){
  const x=compoDe(c,s);if(x)return x.sce;const T=G6P.tablesClasse(c),ici=T.filter(t=>t.seance===s).map(t=>t.sce);if(ici.length)return Math.max(...ici);
  const av=Object.entries(DB.compo||{}).filter(([k])=>k.startsWith(norm(c)+'|')&&+k.slice(k.lastIndexOf('|')+1)<s).map(([,y])=>y.sce);
  return Math.min(3,Math.max(0,...T.filter(t=>t.seance<s).map(t=>t.sce),...av)+1);
}
let SCEN=null,BR=1,SEL=null; // n° de SCE choisi avant de composer ; niveau en cours de saisie ; élève touché
function composer(c,s,sce){
  const E=etat(c,s),t=ranger(parNiveau(c,s,E.J),fois3(c,s));
  (DB.compo=DB.compo||{})[cle(c,s)]={sce,t,d:marqueurs(t,E.D),ts:Math.round(Date.now()/1000)};
}
// Ce que l'appel dit de plus que les tables
function ecarts(c,s,x){
  const E=etat(c,s),J=new Set(E.J),D=new Set(E.D),la=new Set(x.t.flat()),ma=new Set(Object.values(x.d||{}));
  return {partis:x.t.flat().filter(n=>!J.has(n)),sans:E.J.filter(n=>!la.has(n)),marqPartis:[...ma].filter(n=>!D.has(n)),disp:E.D.filter(n=>!ma.has(n)),E};
}
const recue=(c,s,x,J)=>G6P.tablesClasse(c).find(t=>t.sce===x.sce&&t.seance>=s&&t.joueurs.filter(n=>J.some(j=>norm(j)===norm(n))).length>=Math.min(3,J.length));
const finis=t=>t.m.filter(m=>m.x||m.b.length>=2*G26.balles).length;
const pourQR=(c,s)=>{const x=compoDe(c,s);return x&&x.t.some(J=>J.length)?{s:+s,sce:x.sce,t:x.t,d:x.d||{}}:null};
const enClair=(c,s)=>{const x=pourQR(c,s);if(!x)return null;const t={},d={};x.t.forEach((J,k)=>{if(J.length)t[k+1]=J.slice()});Object.entries(x.d).forEach(([k,n])=>d[+k+1]=n);return {s:x.s,sce:x.sce,t,d}};

/* ---------- Écran ---------- */
const pl=(n,m)=>n+' '+m+(n>1?'s':'');
function resume(n){const [a,b,r]=tailles(n),L=[];if(a)L.push(pl(a,'table')+' de 4');if(b)L.push(pl(b,'table')+' de 3');return (L.join(' et ')||'pas assez de joueurs')+(r&&(a||b)?', '+pl(r,'élève')+' en trop':'')}
function vue(){
  const c=classeL();if(!c||!G6P.estG26(c))return `<h2>Tables de la SCE</h2><p class="muted">Choisis une classe réglée sur le parcours GAREEPS 2026 (onglet Classes).</p>`;
  const s=seance(),x=compoDe(c,s),E=etat(c,s),sce=x?x.sce:SCEN||sceProposee(c,s),D=points(c,s),sans=E.J.filter(n=>!+D[n]);
  const S=[1,2,3,4,5,6,7,8,9];
  let h=`<h2>Tables de la SCE · ${esc(c)}</h2>
  <div class="strip">${S.map(n=>`<button type="button" data-ts="seance" data-v="${n}" class="${n===s?'ici':''}">S${n}</button>`).join('')}</div>
  <section class="carte"><div class="rangee" style="align-items:center"><b>SCE n°</b>${[1,2,3].map(n=>`<button type="button" class="bt mini${n===sce?' orange':''}" data-ts="sce" data-v="${n}" aria-pressed="${n===sce}">${n}</button>`).join('')}</div>
  <p style="margin:10px 0 0"><b>${pl(E.J.length,'joueur')} présent${E.J.length>1?'s':''}</b>${E.D.length?', '+pl(E.D.length,'inapte')+' pour marquer':''}${E.A.length?', '+pl(E.A.length,'absent'):''} : <b>${resume(E.J.length)}</b>.</p>
  ${E.fait?'':'<p class="avert small">L’appel de cette séance n’est pas fait : tout le monde est compté présent. <button type="button" class="lien" data-ts="appel">Faire l’appel</button></p>'}</section>`;
  if(!x&&sans.length){
    const n1=sans.filter(n=>niv(c,n)===1).length,n3=sans.filter(n=>niv(c,n)===3).length,tous=sans.length===E.J.length;
    h+=`<section class="carte"><h3>Le niveau (facultatif)</h3><p class="small" style="margin-top:0">${tous?'Pas encore de classement ATP.':'Ces élèves n’ont pas encore de match ATP. Pour les autres, le classement ATP donne le niveau.'} Touche les forts, puis les débutants. Les autres restent moyens.</p>
    <div class="ts-br"><button type="button" class="b1${BR===1?' on':''}" data-ts="br" data-v="1" aria-pressed="${BR===1}">Forts · ${n1}</button><button type="button" class="b3${BR===3?' on':''}" data-ts="br" data-v="3" aria-pressed="${BR===3}">Débutants · ${n3}</button></div>
    <div class="ts-n">${sans.map(n=>`<button type="button" class="n${niv(c,n)}" data-ts="niv" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div></section>`;
  }
  if(!x)return h+`<p><button type="button" class="bt orange" data-ts="composer" style="min-height:56px;width:100%;max-width:560px"${E.J.length<3?' disabled':''}>Composer les tables</button></p>
  <p class="small muted">Compose avant de montrer le QR du jour : chaque téléphone trouvera sa table tout seul. Tu préfères placer les élèves de vive voix ? Ne compose rien : chaque table tape son numéro et ses noms sur son téléphone.</p>`;
  const e=ecarts(c,s,x),chg=e.partis.length||e.sans.length||e.marqPartis.length||e.disp.length,ma=x.d||{},R=x.t.map(J=>J.length?recue(c,s,x,J):null),nR=R.filter(Boolean).length,nT=x.t.filter(J=>J.length).length;
  const nom=(n,cl)=>`<button type="button" class="no${cl||''}${SEL===n?' sel':''}" data-ts="nom" data-v="${esc(n)}">${esc(n)}</button>`;
  if(e.partis.length||e.sans.length||e.marqPartis.length)h+=`<section class="carte ts-al"><b>L’appel a changé.</b> ${e.partis.length?`Plus là : ${e.partis.map(esc).join(', ')}. `:''}${e.marqPartis.length?`Ne marque plus : ${e.marqPartis.map(esc).join(', ')}. `:''}${e.sans.length?`Sans table : ${e.sans.map(esc).join(', ')}. `:''}<br><button type="button" class="bt mini" data-ts="maj" style="margin-top:8px">Mettre à jour les tables</button> <span class="small">Les autres élèves ne bougent pas, ou presque.</span></section>`;
  h+=`<div class="rangee" style="margin:12px 0"><button type="button" class="bt orange" data-ts="plein">⛶ Afficher en grand</button><button type="button" class="bt" data-ts="qr">▦ QR du jour</button><button type="button" class="bt" data-ts="composer">Recomposer</button></div>
  <p class="small" style="margin:0 0 8px">${SEL?`<b>${esc(SEL)}</b> : touche un autre nom pour les échanger${x.t.flat().includes(SEL)?', ou <button type="button" class="lien" data-ts="retirer">retire-le de sa table</button>':''}.`:'Touche deux noms pour les échanger.'}${nR?` <b>${nR} table${nR>1?'s':''} reçue${nR>1?'s':''} sur ${nT}.</b>`:''}</p>
  <div class="ts-t">${x.t.map((J,k)=>J.length?`<div class="ts-c${J.length<3?' al':''}"><h4><span>Table ${k+1}</span><small>${R[k]?(finis(R[k])<R[k].m.length?'reçue : '+finis(R[k])+' matchs sur '+R[k].m.length:'✓ reçue'):J.length===3?'à 3':J.length<3?'il en faut 3':''}</small></h4>
    ${J.map(n=>nom(n,e.partis.includes(n)?' abs':'')).join('')}${SEL&&!J.includes(SEL)&&J.length<4&&e.E.J.includes(SEL)?`<button type="button" class="no plus" data-ts="place" data-v="${k}">＋ mettre ici</button>`:''}
    ${ma[k]?`<p class="small" style="margin:6px 0 0">🩹 ${esc(ma[k])} marque</p>`:''}</div>`:'').join('')}</div>
  ${e.disp.length?`<p class="small muted">Inapte${e.disp.length>1?'s':''} sans table : ${e.disp.map(esc).join(', ')}.</p>`:''}
  <p class="small muted">Montre le QR du jour après avoir composé : chaque téléphone trouve sa table tout seul. Si tu changes les tables ensuite, fais-le rescanner.</p>
  <p><button type="button" class="bt mini danger" data-ts="effacer">Effacer ces tables</button></p>`;
  return h;
}
// Dans l'onglet Appel : la suite logique une fois l'appel fait
function carteAppel(){
  const c=classeL();if(!c||!G6P.estG26(c))return '';const s=seance(),x=compoDe(c,s),n=etat(c,s).J.length;
  return `<section class="carte"><h3>SCE aujourd’hui ?</h3><p class="small" style="margin-top:0">${x?`SCE n°${x.sce} : ${pl(x.t.filter(J=>J.length).length,'table')} composée${x.t.length>1?'s':''}.`:`${pl(n,'joueur')} présent${n>1?'s':''} : ${resume(n)}.`}</p><button type="button" class="bt${x?'':' orange'}" data-ts="voir">${x?'Voir les tables':'Composer les tables'}</button></section>`;
}
const bouton=c=>{const s=seance(),x=compoDe(c,s);return `<p style="margin:0 0 10px"><button type="button" class="bt" data-ts="voir">🏓 Tables de la SCE${x?' · séance '+s+' : '+x.t.filter(J=>J.length).length:''}</button></p>`};

/* ---------- Affichage en grand : chacun trouve sa table ---------- */
function plein(){
  let z=document.getElementById('ts-plein');const c=classeL(),s=seance(),x=c&&compoDe(c,s);if(!x){if(z)z.remove();return}
  if(!z){z=document.createElement('div');z.id='ts-plein';document.body.appendChild(z)}
  const C=G26.courts((DB.classesL[c]||{}).eleves||[]),d=x.d||{},T=x.t.map((J,k)=>[k,J]).filter(([,J])=>J.length);
  z.innerHTML=`<div class="tp-h"><h1>SCE n°${x.sce} · trouve ta table</h1><span><button type="button" class="bt" data-ts="qr">▦ QR du jour</button> <button type="button" class="bt noir" data-ts="fermer">Fermer</button></span></div>
  <div class="tp-g">${T.map(([k,J])=>`<div class="tp-c"><b class="tp-n">${k+1}</b><div class="tp-l">${J.map(n=>`<span>${esc(C[n]||n)}</span>`).join('')}${d[k]?`<span class="tp-m">🩹 ${esc(C[d[k]]||d[k])}</span>`:''}</div></div>`).join('')}</div>
  <p class="tp-p">Un seul téléphone par table : onglet SCE.</p>`;
  // la plus grande écriture qui tient à l'écran, en essayant plusieurs nombres de colonnes
  const g=z.querySelector('.tp-g'),tient=()=>g.scrollHeight<=g.clientHeight+1&&![...g.querySelectorAll('.tp-l span')].some(e=>e.scrollWidth>e.clientWidth+1);let best=[0,3];
  for(let k=1;k<=Math.min(6,T.length);k++){g.style.gridTemplateColumns='repeat('+k+',minmax(0,1fr))';for(let f=52;f>=14&&f>best[0];f-=2){g.style.setProperty('--f',f+'px');if(tient()){best=[f,k];break}}}
  g.style.gridTemplateColumns='repeat('+best[1]+',minmax(0,1fr))';g.style.setProperty('--f',(best[0]||14)+'px');
}
window.addEventListener('resize',()=>{if(document.getElementById('ts-plein'))plein()});

/* ---------- Actions ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest&&ev.target.closest('[data-ts]');if(!b)return;const a=b.dataset.ts,v=b.dataset.v,c=classeL(),s=seance();if(!c)return;
  const x=compoDe(c,s),y=scrollY,fin=()=>{sauver();rendre();scrollTo(0,y)};
  const lieu=n=>{for(let k=0;k<x.t.length;k++){const i=x.t[k].indexOf(n);if(i>=0)return [k,i]}return null};
  switch(a){
    case 'voir':SEL=SCEN=null;DB.vue='tables';sauver();rendre();scrollTo(0,0);return;
    case 'appel':DB.vue='appel';sauver();rendre();scrollTo(0,0);return;
    case 'seance':DB.seance=+v;SEL=SCEN=null;fin();return;
    case 'sce':if(x)x.sce=+v;else SCEN=+v;fin();return;
    case 'br':BR=+v;fin();return;
    case 'niv':{const N=DB.niv=DB.niv||{},k=cle(c,v);if(N[k]===BR)delete N[k];else N[k]=BR;fin();return}
    case 'composer':if(x&&!confirm('Refaire toutes les tables de la séance '+s+' ?'))return;composer(c,s,x?x.sce:SCEN||sceProposee(c,s));SEL=null;sauver();rendre();scrollTo(0,0);return;
    case 'maj':{const E=etat(c,s),av=x.d||{};x.t=ajuster(x.t,E.J,k=>E.D.includes(av[k]));const d={};Object.entries(av).forEach(([k,n])=>{if(E.D.includes(n)&&(x.t[k]||[]).length)d[k]=n});
      // inaptes sans rôle : aux tables qui n'ont pas de marqueur, celles de 3 d'abord
      const l=x.t.map((J,i)=>i).filter(i=>x.t[i].length&&!d[i]).sort((p,q)=>x.t[p].length-x.t[q].length||p-q);E.D.filter(n=>!Object.values(d).includes(n)).forEach(n=>{if(l.length)d[l.shift()]=n});x.d=d;SEL=null;fin();return}
    case 'nom':{if(!SEL||SEL===v){SEL=SEL===v?null:v;fin();return}const p=lieu(SEL),q=lieu(v);if(p&&q){x.t[p[0]][p[1]]=v;x.t[q[0]][q[1]]=SEL}SEL=null;fin();return}
    case 'place':{const p=lieu(SEL);if(p)x.t[p[0]].splice(p[1],1);x.t[+v].push(SEL);SEL=null;fin();return}
    case 'retirer':{const p=lieu(SEL);if(p)x.t[p[0]].splice(p[1],1);SEL=null;fin();return}
    case 'effacer':if(!confirm('Effacer les tables de la séance '+s+' ? Les résultats déjà reçus restent.'))return;delete DB.compo[cle(c,s)];SEL=null;fin();return;
    case 'plein':plein();return;
    case 'fermer':{const z=document.getElementById('ts-plein');if(z)z.remove();return}
    case 'qr':if(window.EPSCode&&EPSCode.choisirSeance)EPSCode.choisirSeance('ttp',c,String(s));qrDemarrage(c);return;
  }
});
const css=document.createElement('style');css.textContent=`
.ts-br{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0;max-width:560px}.ts-br button{min-height:52px;border-radius:12px;border:2px solid var(--trait);background:var(--craie);color:var(--encre);font:800 17px var(--t);cursor:pointer}
.ts-br .b1.on{background:#334155;border-color:#334155;color:#fff}.ts-br .b3.on{background:#e0e7ff;border-color:#4338ca;color:#312e81}
.ts-n{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}@media(min-width:620px){.ts-n{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:760px){.ts-n{grid-template-columns:repeat(4,minmax(0,1fr))}}
.ts-n button{min-height:52px;border-radius:12px;border:2px solid var(--trait);background:var(--craie);color:var(--encre);font:700 16px/1.15 var(--t);text-align:left;padding:6px 12px;cursor:pointer;overflow-wrap:anywhere}
.ts-n .n1{background:#334155;border-color:#334155;color:#fff}.ts-n .n3{background:#e0e7ff;border-color:#4338ca;color:#312e81}
.ts-t{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(205px,1fr))}
.ts-c{border:2px solid var(--trait);border-radius:14px;padding:10px;background:var(--craie)}.ts-c.al{border-color:var(--alerte)}
.ts-c h4{margin:0 0 6px;font:800 20px var(--d);display:flex;justify-content:space-between;align-items:baseline;gap:8px}.ts-c h4 small{font:700 14px var(--t);color:var(--repere,#5b6470)}
.ts-c .no{display:block;width:100%;min-height:46px;text-align:left;border-radius:10px;border:1.5px solid var(--trait);background:var(--craie);color:var(--encre);margin:5px 0;padding:4px 10px;font:700 16px/1.15 var(--t);cursor:pointer;overflow-wrap:anywhere}
.ts-c .no.sel{background:#1c2128;border-color:#1c2128;color:#fff}.ts-c .no.abs{border-color:var(--alerte);color:var(--alerte);text-decoration:line-through}.ts-c .no.plus{border-style:dashed;font-weight:400}
.ts-al{border-color:var(--alerte)}
#ts-plein{position:fixed;inset:0;z-index:40;background:#f3f5f8;color:#1c2128;display:flex;flex-direction:column;gap:12px;padding:max(14px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
#ts-plein .tp-h{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}#ts-plein h1{margin:0;font:900 clamp(24px,4vw,40px)/1.05 var(--d)}
#ts-plein .tp-g{flex:1;min-height:0;display:grid;gap:12px;align-content:start;overflow:auto;--f:28px}
#ts-plein .tp-c{display:flex;align-items:center;gap:calc(var(--f)*.5);background:#fff;border:2px solid #dde2e8;border-radius:16px;padding:calc(var(--f)*.35) calc(var(--f)*.5)}
#ts-plein .tp-n{flex:none;min-width:calc(var(--f)*2);text-align:center;font:900 calc(var(--f)*2.1)/1 var(--d);color:var(--ligne)}
#ts-plein .tp-l{flex:1;min-width:0}#ts-plein .tp-l span{display:block;font:700 var(--f)/1.22 var(--t);white-space:nowrap;overflow:hidden}#ts-plein .tp-l .tp-m{font-weight:400;color:#5b6470}
#ts-plein .tp-p{margin:0;text-align:center;font-size:18px;color:#5b6470}
@media print{#ts-plein{display:none}}`;
document.head.appendChild(css);

window.TSCE={vue,carteAppel,bouton,pourQR,enClair,composer,etat,tailles,ranger,marqueurs,ajuster,parNiveau,plein};
})();
