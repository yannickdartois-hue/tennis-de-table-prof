/* =====================================================================
   prof-or.js — « Partenaire en Or » dans l'outil prof (tennis de table, badminton)
   Recopié TEL QUEL dans tennis-de-table-prof et badminton-prof.
   Chargé après prof.js et prof-plus.js : <script src="prof-or.js" data-act="tt|bad">.
   - Onglet « Défis or » : réglages de la classe (niveaux, règles, séances où
     l'onglet apparaît chez les élèves), saisie directe sur l'iPad, synthèse,
     export CSV.
   - Réception : QR « Défis or » (t:'O') et fichiers « type: or » des téléphones.
   - Le réglage part vers les téléphones dans le QR du jour (champ « po »).
   - Aide à la note seulement : rappel dans la fiche élève et sous la note,
     jamais une note automatique.
   ===================================================================== */
(function(){
'use strict';
const ACT=(document.currentScript&&document.currentScript.dataset.act)||'tt';
const O=window.EPSOr;if(!O)return;
const esc=O.esc,NBS=9;
const enDemo=()=>typeof DEMO!=='undefined'&&DEMO;
function base(){DB.po=DB.po||{};const P=DB.po;P.cfg=P.cfg||{};P.d=P.d||{};P.x=P.x||{};return P}
const kc=c=>norm(c==null?DB.classe:c);
const R=c=>O.reglage(ACT,base().cfg[kc(c)]);
function setR(o,c){base().cfg[kc(c)]=Object.assign(O.compact(R(c)),o)}
const cle=(c,s)=>kc(c)+'|'+s;
function brutSeance(c,s){const J=base().d[cle(c,s)]||{},X=base().x,out={};Object.entries(J).forEach(([n,L])=>{const l=(L||[]).filter(d=>!X[d.id]);if(l.length)out[n]=l});return out}
function seanceCour(){const s=+base().s||+DB.seance||1;return Math.min(NB_MAX(),Math.max(1,Math.floor(s)))}
const NB_MAX=()=>NBS;
const lst=()=>{const L=typeof liste==='function'?liste():[];return L.length?L.slice():(typeof eleves==='function'?eleves().map(nomAffiche):[])};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function seancesAvec(c){const p=kc(c)+'|';return Object.keys(base().d).filter(k=>k.startsWith(p)&&Object.keys(brutSeance(c,+k.slice(p.length))).length).map(k=>+k.slice(p.length)).sort((a,b)=>a-b)}
function fusionSeance(c,s){return O.fusion(R(c),brutSeance(c,s),lst())}
let TT=null;function toast(t){clearTimeout(TT);let d=document.querySelector('.por-toast');if(!d){d=document.createElement('div');d.className='por-toast';document.body.appendChild(d)}d.textContent=t;TT=setTimeout(()=>d.remove(),2600)}

/* ---------- Réception ---------- */
function recevoir(c,s,groupe,src,ts){
  const P=base(),k=cle(c,s),J=P.d[k]=P.d[k]||{};let n=0;
  groupe.forEach(([nom,L])=>{const garde=(J[nom]||[]).filter(d=>d.src==='prof');
    J[nom]=garde.concat((L||[]).map(d=>({k:+d.k,p:String(d.p||''),ts:+d.ts||ts||0,id:String(d.id||uid()),src,m:d.m?1:0})).filter(d=>d.k>=1&&d.k<=3&&d.p));n+=(L||[]).length});
  if(!(c in (DB.classesL||{}))&&typeof retenirNom==='function'){} // rien : la classe vient des QR des élèves
  return n;
}
function depuisQR(q){const n=recevoir(q.c||'',+q.s,(q.g||[]).map(([nom,L])=>[nom,(L||[]).map(([k,p,ts,id,m])=>({k,p,ts,id,m}))]),'qr',q.ts);
  return 'Partenaire en Or · séance '+q.s+' : '+n+' défi'+(n>1?'s':'')}
function depuisFichier(o){const G=Object.entries(o.defis||{}).map(([nom,L])=>[nom,(L||[]).map(d=>({k:d.niveau,p:d.partenaire,ts:d.ts,id:d.id,m:d.miroir}))]);
  const n=recevoir(o.classe||'',+o.seance,G,'fichier',Date.parse(o.exportedAt)/1000||0);
  return 'Partenaire en Or · séance '+o.seance+' : '+n+' défi'+(n>1?'s':'')}
const io=importerObjet;importerObjet=function(o,src){if(o&&o.type==='or')return depuisFichier(o);return io(o,src)};
const iq=importerQR;importerQR=function(q){if(q&&q.t==='O')return depuisQR(q);return iq(q)};
/* Le réglage part dans le QR du jour de la classe (séances où l'onglet apparaît) */
if(window.TTQR&&TTQR.encoder){const enc=TTQR.encoder;TTQR.encoder=function(q){
  if(q&&q.t==='C'&&q.c){const C=base().cfg[kc(q.c)];if(C&&Array.isArray(C.s)&&C.s.length)q=Object.assign({},q,{po:O.compact(R(q.c))})}
  return enc.apply(this,[q].concat([].slice.call(arguments,1)))}}

/* ---------- Démo : défis fictifs ---------- */
function remplirDemo(){
  const L=lst();if(L.length<4||seancesAvec().length)return;
  let g=7;const rnd=()=>(g=(g*9301+49297)%233280)/233280;
  [3,5].forEach(s=>{const J={};L.forEach((n,i)=>{const nb=2+Math.floor(rnd()*5);J[n]=[];for(let j=0;j<nb;j++){const p=L[Math.floor(rnd()*L.length)];if(p===n)continue;const k=rnd()<.45?1:rnd()<.7?2:3;
    if(J[n].some(d=>d.k===k&&d.p===p))continue;J[n].push({k,p,ts:1700000000+i*60+j,id:'demo'+s+i+j,src:'qr'})}});base().d[cle(DB.classe,s)]=J});
  setR({s:[3,5]});base().s=5;
}

/* ---------- Écran ---------- */
const VUE={onglet:'saisie'};
function vue(){
  O.styles();styles();
  if(enDemo())remplirDemo();
  const P=R(),s=seanceCour(),L=lst(),F=fusionSeance(DB.classe,s),max=O.maxDefis(P,L.length);
  const noms=L.length?L:Object.keys(F).sort();
  const tab=(id,t)=>`<button type="button" data-act="poron" data-v="${id}" class="bt mini${VUE.onglet===id?' noir':''}">${t}</button>`;
  let h=`<h2 class="or-titre"><span class="or-logo"><img src="img/partenaire-or.webp" alt=""></span>Partenaire en Or${DB.classe?' · '+esc(DB.classe):''}</h2>
  <div class="rangee noprint" style="align-items:center;gap:8px"><b>Séance</b>${Array.from({length:NBS},(_,i)=>`<button type="button" class="bt mini${s===i+1?' noir':''}" data-act="pors" data-v="${i+1}">${i+1}</button>`).join('')}</div>
  <div class="rangee noprint" style="margin:10px 0">${tab('saisie','✏️ Saisie')}${tab('synthese','📊 Synthèse')}${tab('reglages','⚙ Réglages et QR du jour')}</div>`;
  if(!DB.classe&&!noms.length)return h+'<p class="avert">Choisis d’abord une classe (onglet Classes).</p>';
  if(VUE.onglet==='reglages')h+=vReglages(P);
  else if(VUE.onglet==='synthese')h+=vSynthese(P,s,F,max,noms);
  else h+=vSaisie(P,s,F,max,noms);
  return h;
}
function vSaisie(P,s,F,max,noms){
  const actifs=P.s.includes(s);
  return `${actifs?'':`<p class="small muted noprint">Séance ${s} : l’onglet Défis n’est pas ouvert chez les élèves (⚙ Réglages). Tu peux quand même saisir ici.</p>`}
  <section class="carte"><h3>Défis réussis · séance ${s}</h3><p class="small muted" style="margin-top:0">Touche ＋ pour noter un défi (niveau puis partenaire)${P.rc?' : il compte pour les deux élèves':''}. Toucher une médaille la retire. ${max} défis au plus par élève.</p>
  <div class="por-tab">${noms.map(n=>{const L=(F[n]||[]),b=O.bilan(P,L,max);
    return `<div class="por-l"><span class="por-n"><b>${esc(n)}</b><small>${O.fr(b.pts)} pts · ${b.nb} défi${b.nb>1?'s':''} · ${b.part} part.</small></span><span class="por-d">${L.slice(0,max).map(d=>`<button type="button" class="or-med or-m${d.k}" data-act="porx" data-n="${esc(n)}" data-p="${esc(d.p)}" data-k="${d.k}" title="${esc(P.n[d.k-1].nom)} avec ${esc(d.p)}">${O.MED[d.k-1]} ${esc(O.prenom(d.p))}</button>`).join('')}</span><button type="button" class="bt mini noir noprint" data-act="poradd" data-n="${esc(n)}"${L.length>=max?' disabled':''}>＋</button></div>`}).join('')}</div></section>`;
}
function vSynthese(P,s,F,max,noms){
  const lig=noms.map(n=>Object.assign({n},O.bilan(P,F[n]||[],max))).sort((a,b)=>b.pts-a.pts||b.part-a.part||a.n.localeCompare(b.n));
  const tot=[0,0,0];lig.forEach(x=>x.nv.forEach((v,i)=>tot[i]+=v));const fait=lig.filter(x=>x.nb);
  const C=cycle(P,noms);
  return `<section class="carte"><h3>Séance ${s}</h3>
  <div class="chiffres"><div><b>${fait.length}</b>élèves ont réussi un défi</div><div><b>${fait.length?O.fr(fait.reduce((a,x)=>a+x.pts,0)/fait.length):'–'}</b>points moyens</div><div><b>${fait.length?O.fr(fait.reduce((a,x)=>a+x.part,0)/fait.length):'–'}</b>partenaires différents (moy.)</div>${tot.map((v,i)=>`<div><b>${v}</b>${O.MED[i]} ${esc(P.n[i].nom)}</div>`).join('')}</div>
  <div class="tablewrap"><table class="cl"><thead><tr><th>Rang</th><th>Élève</th><th>Points</th><th>Défis</th><th>Partenaires</th>${P.n.map((x,i)=>`<th>${O.MED[i]}</th>`).join('')}</tr></thead><tbody>
  ${lig.map((x,i)=>`<tr><td>${x.nb?i+1:'–'}</td><td>${esc(x.n)}</td><td><b>${O.fr(x.pts)}</b></td><td>${x.nb}</td><td>${x.part}</td>${x.nv.map(v=>`<td>${v||''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="carte"><h3>Cycle (séances ${C.S.length?C.S.join(', '):'—'})</h3><p class="small muted" style="margin-top:0">Aide à la note (coopérer avec tous, rôle de partenaire) : jamais une note automatique.</p>
  <div class="tablewrap"><table class="cl bil"><thead><tr><th>Élève</th>${C.S.map(x=>`<th>S${x}</th>`).join('')}<th>Total</th><th>Partenaires différents</th></tr></thead><tbody>
  ${C.L.map(x=>`<tr><td>${esc(x.n)}</td>${C.S.map(t=>`<td>${x.par[t]!=null?O.fr(x.par[t]):'–'}</td>`).join('')}<td><b>${O.fr(x.pts)}</b></td><td>${x.part}</td></tr>`).join('')}</tbody></table></div></section>
  <div class="rangee noprint"><button class="bt" type="button" data-act="porcsv" data-v="seance">⬇ CSV de la séance ${s}</button><button class="bt" type="button" data-act="porcsv" data-v="cycle">⬇ CSV du cycle</button><button class="bt mini" type="button" data-act="imprimer">🖨 Imprimer</button></div>`;
}
function cycle(P,noms,c){
  const S=seancesAvec(c),parS={};S.forEach(t=>parS[t]=O.fusion(P,brutSeance(c,t),lst()));const max=O.maxDefis(P,lst().length);
  const L=noms.map(n=>{const par={};let pts=0;const part=new Set();S.forEach(t=>{const l=parS[t][n];if(l&&l.length){const b=O.bilan(P,l,max);par[t]=b.pts;pts+=b.pts;l.slice(0,max).forEach(d=>part.add(norm(d.p)))}});return {n,par,pts:Math.round(pts*10)/10,part:part.size}}).sort((a,b)=>b.pts-a.pts||a.n.localeCompare(b.n));
  return {S,L};
}
function vReglages(P){
  const c=Object.keys(DB.classesL||{}).find(x=>norm(x)===norm(DB.classe));
  return `<section class="carte"><h3>Chez les élèves</h3><p class="small muted" style="margin-top:0">L’onglet <b>Défis</b> apparaît sur les téléphones les séances cochées. Le réglage part dans le <b>QR du jour</b> : coche, puis affiche le QR du jour à la classe.</p>
  <div class="rangee">${Array.from({length:NBS},(_,i)=>`<label class="por-ck"><input type="checkbox" data-por="s" value="${i+1}"${P.s.includes(i+1)?' checked':''}> S${i+1}</label>`).join('')}</div>
  ${c?`<p class="noprint" style="margin-bottom:0"><button class="bt orange" type="button" data-act="qrdem" data-v="${esc(c)}">▦ Afficher le QR du jour de ${esc(c)}</button></p>`:'<p class="small muted">Importe la liste de la classe (onglet Classes) pour afficher son QR du jour.</p>'}</section>
  <section class="carte"><h3>Niveaux des défis</h3><p class="small muted" style="margin-top:0">Calés sur l’axe GAREEPS « Assurer la continuité du jeu ». Modifier un niveau recalcule les points déjà reçus. Les téléphones reçoivent la nouvelle version au prochain QR du jour.</p>
  ${P.n.map((x,i)=>`<div class="por-nv"><span class="or-med or-m${i+1}">${O.MED[i]}</span><input type="text" data-por="nom" data-i="${i}" value="${esc(x.nom)}" aria-label="Nom du niveau ${i+1}"><input type="number" min="0" max="20" step="0.5" data-por="pts" data-i="${i}" value="${x.pts}" aria-label="Points du niveau ${i+1}"><input type="text" data-por="c" data-i="${i}" value="${esc(x.c)}" aria-label="Critère de réussite du niveau ${i+1}"></div>`).join('')}
  <div class="grille2"><div><label class="ch" for="por-r">Même partenaire</label><select id="por-r" data-por="r">${Object.entries(O.REJOUER).map(([k,t])=>`<option value="${k}"${P.r===k?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
  <div><label class="ch" for="por-rc">Réciprocité</label><select id="por-rc" data-por="rc"><option value="1"${P.rc?' selected':''}>Oui : le défi compte pour les deux</option><option value="0"${P.rc?'':' selected'}>Non : chacun note ses défis</option></select></div>
  <div><label class="ch" for="por-d">Défis au plus par élève et par séance (vide = nombre d’élèves − 1)</label><input id="por-d" type="number" min="0" max="40" data-por="d" value="${P.d||''}"></div>
  <div><label class="ch" for="por-regle">Consigne de rotation</label><input id="por-regle" type="text" data-por="regle" value="${esc(P.regle)}"></div></div>
  <p class="noprint"><button class="bt mini" type="button" data-act="porreset">↺ Rétablir les niveaux proposés</button></p></section>`;
}

/* ---------- Fenêtre (niveau puis partenaire) ---------- */
function fenetre(html){fermerF();const d=document.createElement('div');d.className='por-voile';d.innerHTML=`<div class="por-fen" role="dialog" aria-modal="true">${html}</div>`;d.addEventListener('click',e=>{if(e.target===d)fermerF()});document.body.appendChild(d)}
function fermerF(){document.querySelectorAll('.por-voile').forEach(x=>x.remove())}
function fenNiveau(n){const P=R();
  fenetre(`<h3>Défi réussi par ${esc(n)}</h3><div class="or-niv">${P.n.map((x,i)=>`<button type="button" data-act="porniv2" data-n="${esc(n)}" data-k="${i+1}" style="background:${O.COUL[i]}"><i aria-hidden="true">${O.MED[i]}</i><span><b>${esc(x.nom)}</b><small>${esc(x.c)}</small></span><span class="pt">+${O.fr(x.pts)}</span></button>`).join('')}</div><div class="rangee" style="margin-top:12px"><button class="bt" type="button" data-act="porfermer">Annuler</button></div>`)}
function fenPartenaire(n,k){const P=R(),s=seanceCour(),F=fusionSeance(DB.classe,s),dispo=O.possibles(P,n,lst(),F[n]||[],k);
  fenetre(`<h3>${O.MED[k-1]} ${esc(P.n[k-1].nom)} · ${esc(n)} avec qui ?</h3>${dispo.length?`<div class="or-part">${dispo.map(p=>`<button type="button" data-act="porok2" data-n="${esc(n)}" data-k="${k}" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>`:'<p>Plus aucun partenaire possible à ce niveau.</p>'}<div class="rangee" style="margin-top:12px"><button class="bt" type="button" data-act="porfermer">Annuler</button></div>`)}

/* ---------- Évènements ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-act^="por"]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;
  switch(a){
    case 'poron':VUE.onglet=v;break;
    case 'pors':base().s=+v;break;
    case 'porfermer':fermerF();return;
    case 'poradd':fenNiveau(b.dataset.n);return;
    case 'porniv2':fenPartenaire(b.dataset.n,+b.dataset.k);return;
    case 'porok2':{const s=seanceCour(),k=cle(DB.classe,s),J=base().d[k]=base().d[k]||{},n=b.dataset.n;(J[n]=J[n]||[]).push({k:+b.dataset.k,p:b.dataset.p,ts:Math.round(Date.now()/1000),id:uid(),src:'prof'});fermerF();toast(n+' : défi noté avec '+b.dataset.p);break}
    case 'porx':{const n=b.dataset.n,p=b.dataset.p,kk=+b.dataset.k,s=seanceCour();if(!confirm('Retirer ce défi ('+R().n[kk-1].nom+') entre '+n+' et '+p+' ?'))return;
      // on écarte tous les enregistrements de ce duo à ce niveau (des deux côtés), sans toucher aux autres
      const B=base(),J=B.d[cle(DB.classe,s)]||{};[[n,p],[p,n]].forEach(([x,y])=>Object.keys(J).filter(z=>norm(z)===norm(x)).forEach(z=>(J[z]||[]).forEach(d=>{if(d.k===kk&&norm(d.p)===norm(y))B.x[d.id]=1})));break}
    case 'porreset':if(!confirm('Remettre les niveaux proposés ?'))return;setR({n:O.PRESETS[ACT].niveaux.map(x=>Object.assign({},x)),regle:O.REGLE});break;
    case 'porcsv':exporter(v);return;
    default:return;
  }
  e.stopPropagation();sauver();rendre();
},true);
document.addEventListener('change',e=>{const t=e.target,k=t.dataset&&t.dataset.por;if(!k)return;const P=R();
  if(k==='s'){const set=new Set(P.s);if(t.checked)set.add(+t.value);else set.delete(+t.value);setR({s:[...set].sort((a,b)=>a-b)})}
  else if(k==='nom'||k==='pts'||k==='c'){const n=P.n.map(x=>Object.assign({},x));n[+t.dataset.i][k]=k==='pts'?+t.value:t.value;setR({n})}
  else if(k==='r')setR({r:t.value});else if(k==='rc')setR({rc:+t.value});else if(k==='d')setR({d:+t.value||0});else if(k==='regle')setR({regle:t.value});
  sauver();if(k!=='nom'&&k!=='c'&&k!=='regle')rendre();
});

/* ---------- Export CSV ---------- */
function exporter(q){
  const P=R(),s=seanceCour(),L=lst(),max=O.maxDefis(P,L.length),nom=(ACT==='bad'?'Badminton':'Tennis_de_table')+'_Partenaire_en_Or_'+(String(DB.classe||'classe').replace(/[^A-Za-z0-9]+/g,'_'));
  const bareme=P.n.map((x,i)=>x.nom+' = '+String(x.pts).replace('.',',')+' pt'+(x.pts>1?'s':'')+' ('+x.c+')').join(' ; ');
  if(q==='cycle'){const C=cycle(P,L.length?L:Object.keys(fusionSeance(DB.classe,s)));
    telecharger(nom+'_cycle.csv',csv([['Partenaire en Or · '+(DB.classe||'')+' · cycle'],[bareme],[],['Élève'].concat(C.S.map(t=>'S'+t),['Total','Partenaires différents'])].concat(C.L.map(x=>[x.n].concat(C.S.map(t=>x.par[t]!=null?String(x.par[t]).replace('.',','):''),[String(x.pts).replace('.',','),x.part])))));return}
  const F=fusionSeance(DB.classe,s),noms=L.length?L:Object.keys(F).sort();
  const lig=noms.map(n=>{const l=(F[n]||[]).slice(0,max),b=O.bilan(P,l,max);return [n,String(b.pts).replace('.',','),b.nb,b.part].concat(b.nv).concat(l.map(d=>P.n[d.k-1].nom+' avec '+d.p))});
  telecharger(nom+'_S'+s+'.csv',csv([['Partenaire en Or · '+(DB.classe||'')+' · séance '+s],[bareme],[],['Élève','Points','Défis','Partenaires différents'].concat(P.n.map(x=>x.nom),Array.from({length:max},(_,i)=>'D'+(i+1)))].concat(lig)));
}

/* ---------- Aide à la note : fiche élève et onglet Note ---------- */
function resumeEleve(k){
  const c=(k||'').split('|')[0],L=lst(),nom=L.find(n=>cleEleve(DB.classe,n)===k)||(typeof nomAffiche==='function'?nomAffiche(k):'');if(!nom)return null;
  const C=cycle(R(),[nom]),x=C.L[0];if(!x||!C.S.some(t=>x.par[t]!=null))return null;return {x,S:C.S};
}
function fiche(k){const r=resumeEleve(k);if(!r)return '';const {x,S}=r;
  return `<section class="carte"><h3>🥇 Partenaire en Or</h3><p style="margin:0"><b>${O.fr(x.pts)} points</b> · <b>${x.part}</b> partenaire${x.part>1?'s':''} différent${x.part>1?'s':''} · ${S.filter(t=>x.par[t]!=null).map(t=>'S'+t+' : '+O.fr(x.par[t])).join(' · ')}</p><p class="small muted" style="margin:4px 0 0">Aide pour le rôle de partenaire (AFL3) : jamais une note automatique.</p></section>`}
if(window.PLUS){const pf=PLUS.fiche;PLUS.fiche=function(k,Rp){return (pf?pf.apply(this,arguments):'')+fiche(k)}}
if(typeof window.vNote==='function'){const vn=window.vNote;window.vNote=function(){const h=vn.apply(this,arguments);const C=cycle(R(),lst());if(!C.S.length)return h;
  return h+`<section class="carte noprint"><h3>🥇 Partenaire en Or (aide)</h3><p class="small muted" style="margin-top:0">Points cumulés et partenaires différents, séances ${C.S.join(', ')}. Pour le rôle de partenaire (AFL3) : rien n’entre seul dans la note.</p><div class="tablewrap"><table class="cl bil"><thead><tr><th>Élève</th><th>Points</th><th>Partenaires</th></tr></thead><tbody>${C.L.map(x=>`<tr><td>${esc(x.n)}</td><td>${O.fr(x.pts)}</td><td>${x.part}</td></tr>`).join('')}</tbody></table></div></section>`}}

/* ---------- Styles ---------- */
function styles(){if(document.getElementById('por-style'))return;const s=document.createElement('style');s.id='por-style';s.textContent=`
.por-tab{display:flex;flex-direction:column;gap:6px}.por-l{display:flex;align-items:center;gap:10px;border-bottom:1px solid #eef1f4;padding:6px 0}
.por-n{min-width:190px;display:flex;flex-direction:column}.por-n small{color:#5b6470;font-size:15px}.por-d{flex:1;display:flex;gap:6px;flex-wrap:wrap}
.por-d .or-med{border:0;cursor:pointer;min-height:36px}
.por-nv{display:grid;grid-template-columns:auto 9em 5em 1fr;gap:8px;align-items:center;margin:6px 0}.por-nv input{min-height:44px;font:inherit;padding:4px 8px;border:2px solid #c8cfd8;border-radius:10px;box-sizing:border-box;width:100%}
.por-ck{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border:2px solid #c8cfd8;border-radius:12px;font-weight:700}.por-ck input{width:22px;height:22px}
.por-voile{position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.por-fen{background:#fff;color:#1c2128;border-radius:18px;max-width:640px;width:100%;max-height:90vh;overflow:auto;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.3)}.por-fen h3{margin-top:0}
.por-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1c2128;color:#fff;padding:10px 18px;border-radius:12px;z-index:2100;font-weight:700}
@media (max-width:700px){.por-nv{grid-template-columns:auto 1fr 5em}.por-nv input[data-por="c"]{grid-column:1/-1}.por-n{min-width:130px}}
:root[data-theme="dark"] .por-fen{background:#161b22;color:#e6edf3}`;document.head.appendChild(s)}

/* ---------- Mode d'emploi ---------- */
window.addEventListener('load',()=>{const A=window.EPS_AIDE;if(!A||!A.publics||A._or)return;const p=A.publics.find(x=>x.id==='prof')||A.publics[0];if(!p)return;A._or=1;
  p.chapitres.push({t:'🥇 Partenaire en Or (défis coopératifs)',html:`<p style="text-align:center"><img src="img/partenaire-or.webp" alt="" width="96" height="96" style="border-radius:22%"></p><ol>
<li>Onglet <b>Défis or</b> → ⚙ Réglages : coche les séances où l’onglet <b>Défis</b> apparaît chez les élèves, puis affiche le <b>QR du jour</b> (il transporte les niveaux et les règles).</li>
<li>Pendant la séance, chaque élève note ses défis réussis (niveau + partenaire). Tu peux aussi saisir sur l’iPad (✏️ Saisie, bouton ＋).</li>
<li>Fin de séance : les défis arrivent avec les QR et les fichiers habituels (onglet Importer). Un défi noté sur les deux téléphones ne compte qu’une fois.</li>
<li>📊 Synthèse : classement de la séance et du cycle, export CSV. Le total apparaît dans la fiche élève et sous la note : une aide, jamais une note automatique.</li></ol>
<p class="astuce">Idée de situation : « Le Partenaire en Or », EPS Mania. Niveaux calés sur l’axe GAREEPS « Assurer la continuité du jeu ».</p>`})});

window.POP={vue,depuisQR,depuisFichier,fiche};
})();
