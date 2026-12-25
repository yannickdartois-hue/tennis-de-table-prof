/* =====================================================================
   prof-atp.js — Tournoi ATP (règlement d'Arnaud Boissière), classes en parcours GAREEPS 2026
   - Les matchs arrivent des téléphones (fichier « …_atp.json », QR « ATP ») et, en direct,
     du document Grist du tournoi (un seul document pour toutes les classes ; prénom + initiale).
   - Classement de départ d'une séance = points cumulés des séances précédentes, chaque match
     étant compté avec le classement du début de SA séance.
   - Onglet « ATP » : classement de la séance (départ, points du jour, mouvement), refus,
     plein écran pour le vidéoprojecteur, actualisation automatique depuis Grist.
   ===================================================================== */
(function(){
'use strict';
const A=G26.atp;
const classeL=()=>Object.keys(DB.classesL).find(x=>norm(x)===norm(DB.classe));
const prenom=n=>String(n||'').split(/\s+/).find(x=>!(x.length>1&&x===x.toUpperCase()))||String(n||'').split(/\s+/)[0];
const gristDoc=()=>{const u=DB.gristATP;if(!u)return null;const m=/^(https:\/\/[^/]+)\/(?:o\/[^/]+\/)?(?:doc\/)?([A-Za-z0-9]{8,})/.exec(u);return m?{base:m[1],id:m[2]}:null};
const M=()=>DB.atp||(DB.atp={});
const R=()=>DB.atpRefus||(DB.atpRefus={});

/* ---------- Import ---------- */
function ajouter(classe,seance,m,src){
  if(!m||!m.id||!m.a||!m.b)return;const x=M()[m.id];
  if(x&&x.src==='fichier'&&src!=='fichier')return; // le fichier du téléphone fait foi (noms complets)
  const n={id:m.id,classe,seance:+seance,a:m.a,b:m.b,arb:m.arb||'',sa:+m.sa,sb:+m.sb,ts:+m.ts||0,src};
  // décisions du prof (onglet ATP), gardées quand le même match revient : x supprimé, ok validé, cor corrigé (o = saisie d'origine), gx supprimé aussi dans Grist
  if(x){['x','ok','gx'].forEach(k=>{if(x[k])n[k]=x[k]});if(x.cor)Object.assign(n,{cor:1,o:x.o,a:x.a,b:x.b,sa:x.sa,sb:x.sb})}
  M()[m.id]=n;
  // avatar choisi par l'élève (le plus récent l'emporte)
  const AVS=DB.avatars||(DB.avatars={});[[m.a,m.av1],[m.b,m.av2]].forEach(([n,id])=>{if(!id)return;const k=norm(classe)+'|'+norm(n),x=AVS[k];if(!x||(x.ts||0)<=(+m.ts||0))AVS[k]={id,ts:+m.ts||0}});
}
const deClasse=c=>Object.values(M()).filter(m=>norm(m.classe)===norm(c)),valides=c=>deClasse(c).filter(m=>!m.x);
// Matchs qui comptent : ni supprimés par le prof, ni saisis une 2e fois sur un autre téléphone
const comptes=c=>{const L=valides(c),D=G26.atpDoublons(L);return L.filter(m=>!(D[m.id]&&D[m.id].sur))};
function depuisFichier(o){(o.matchs||[]).forEach(m=>ajouter(o.classe||'',o.seance,m,'fichier'));return (o.matchs||[]).length+' match(s) ATP'}
function depuisQR(q){(q.m||[]).forEach(([id,a,b,arb,sa,sb,ts,av1,av2])=>ajouter(q.c||'',q.s,{id,a,b,arb,sa,sb,ts,av1,av2},'qr'));return (q.m||[]).length+' match(s) ATP · séance '+q.s}
// Grist : noms courts → noms de la liste de classe
async function lireGrist(c){
  const g=gristDoc();if(!g)throw new Error('Pas de document Grist réglé (onglet Classes).');
  const r=await fetch(g.base+'/api/docs/'+g.id+'/tables/'+A.table+'/records?filter='+encodeURIComponent(JSON.stringify({classe:[c]})));
  if(r.status===404)return 0;if(!r.ok)throw new Error('Grist répond '+r.status);
  const L=(DB.classesL[c]||{}).eleves||[],C=G26.courts(L),inv={};Object.entries(C).forEach(([n,k])=>inv[k]=n);
  let n=0;const lus=(await r.json()).records.map(x=>x.fields).filter(f=>f.uid&&f.j2!=='REFUS'); // lignes « REFUS » : écrites par cet outil pour les téléphones
  lus.forEach(f=>{const a=inv[f.j1]||f.j1,b=inv[f.j2]||f.j2;
    if(!M()[f.uid])n++;ajouter(c,f.seance,{id:f.uid,a,b,arb:inv[f.arb]||f.arb||'',sa:f.s1,sb:f.s2,ts:f.ts,av1:f.av1||'',av2:f.av2||''},'grist')});
  DB.atpLu=Date.now();sauver();
  try{await corrigerGrist(g,c,lus,C)}catch(e){}
  return n;
}
/* 25/12/2026 : match corrigé ou supprimé dans l'onglet ATP → sa ligne Grist est mise à jour (supprimé = classe « (supprimé) … »,
   que ni les téléphones ni cet outil ne relisent). Comparé à chaque lecture : rien ne se perd si le réseau manque. */
async function corrigerGrist(g,c,lus,C){
  const rec=[],apres=[],court=n=>C[n]||G26.court(n);
  lus.forEach(f=>{const m=M()[f.uid];if(!m)return;
    if(m.x){rec.push({require:{uid:m.id},fields:{classe:'(supprimé) '+c}});apres.push(()=>m.gx=1)}
    else if(m.cor&&(f.j1!==court(m.a)||f.j2!==court(m.b)||+f.s1!==m.sa||+f.s2!==m.sb))rec.push({require:{uid:m.id},fields:{j1:court(m.a),j2:court(m.b),s1:m.sa,s2:m.sb}})});
  deClasse(c).forEach(m=>{if(m.gx&&!m.x){rec.push({require:{uid:m.id},fields:{classe:c}});apres.push(()=>delete m.gx)}});
  if(!rec.length)return;
  const r=await fetch(g.base+'/api/docs/'+g.id+'/tables/'+A.table+'/records?onmany=all&noadd=true',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({records:rec})});
  if(r.ok){apres.forEach(f=>f());sauver()}
}
const suivreGrist=()=>{if(gristDoc()&&navigator.onLine&&classeL())lireGrist(classeL()).catch(()=>{})};

// Refus de la séance → Grist (une ligne par élève, j2 = « REFUS », s1 = nombre), pour les téléphones en ligne
async function envoyerRefus(c){
  const g=gristDoc();if(!g||!c||!navigator.onLine)return;
  const L=(DB.classesL[c]||{}).eleves||[],C=G26.courts(L),E=DB.atpRefusGr||(DB.atpRefusGr={}),rec=[];
  const cles=new Set(Object.keys(R()).concat(Object.keys(E)).filter(k=>k.startsWith(norm(c)+'|')));
  cles.forEach(k=>{const nb=R()[k]||0;if((E[k]||0)===nb)return;const [,ss,nn]=k.split('|'),n=L.find(y=>norm(y)===nn)||nn;
    rec.push({k,nb,r:{require:{uid:'R|'+k},fields:{classe:c,seance:+ss,date:new Date().toISOString().slice(0,10),j1:C[n]||G26.court(n),j2:'REFUS',s1:nb,s2:0,arb:'',ts:Math.round(Date.now()/1000)}}})});
  if(!rec.length)return;
  try{const r=await fetch(g.base+'/api/docs/'+g.id+'/tables/'+A.table+'/records',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({records:rec.map(x=>x.r)})});
    if(r.ok){rec.forEach(x=>{if(x.nb)E[x.k]=x.nb;else delete E[x.k]});sauver()}}catch(e){}
}
/* ---------- Calcul du classement ---------- */
// Renvoie {depart:{nom:pts}, jour:{nom:{pts,v,d,ref}}, total, rangD, rangT, depart0 (1re séance : personne n'avait de point)} pour la séance s
// Absents et dispensés du jour (onglet Appel, ou QR de démarrage reçu par une tablette borne)
const ABS=['absent','abj','disp'];
function absents(c,s){
  const L=(DB.classesL[c]||{}).eleves||[],ap=DB.appel||{};
  const A=L.filter(n=>{const k=cleEleve(c,n);
    if(typeof apStatut==='function'){const st=apStatut(c,String(s),k,null);if(st.s)return st.s==='a'||st.s==='i'}   /* appel à 4 statuts (chantier 10) : absent ou inapte */
    const o=ap[norm(c)+'|'+s+'|'+k];if(o)return ABS.includes(o);const r=DB.rec[k+'|'+s];return !!(r&&r.disp)}); // appel corrigé à la main, sinon « dispensé » envoyé par l'élève
  const base=(DB.atpBase||{})[norm(c)];if(!A.length&&base&&base.s===s&&base.ab)return base.ab.slice();
  return A;
}
function classement(c,s){
  const L=(DB.classesL[c]||{}).eleves||[],tous=valides(c),DBL=G26.atpDoublons(tous),doub=[],gain={};
  const seances=[...new Set(tous.map(m=>m.seance).concat(Object.keys(R()).filter(k=>k.startsWith(norm(c)+'|')).map(k=>+k.split('|')[1])))].filter(x=>x<=s).sort((a,b)=>a-b);
  const P={};L.forEach(n=>P[n]=0);let depart=null,jour={},rangG=null;const hors=[];
  // Tablette « borne » alimentée par le QR de démarrage : points de départ reçus, pas d'historique des séances
  const base=(DB.atpBase||{})[norm(c)];let SE=seances;
  if(base&&s>=base.s){Object.entries(base.p||{}).forEach(([n,v])=>{const x=L.find(y=>norm(y)===norm(n))||n;P[x]=+v});SE=seances.filter(x=>x>=base.s)}
  for(const x of SE.concat(SE.includes(s)?[]:[s])){
    if(x===s)depart=Object.assign({},P);
    const MX=tous.filter(m=>m.seance===x),rk=G26.rangsG(L,P,absents(c,x),MX.flatMap(m=>[m.a,m.b])),J={};
    if(x===s)rangG=rk;
    const paire={};
    MX.sort((a,b)=>a.ts-b.ts).forEach(m=>{const w=m.sa>m.sb?m.a:m.b,l=w===m.a?m.b:m.a;
      if(DBL[m.id]&&DBL[m.id].sur){if(x===s)doub.push(m.id);return} // même match, saisi aussi sur un autre téléphone : compté une fois
      // règlement : 2 matchs au plus contre le même adversaire dans la séance ; au-delà, le match ne compte pas
      const kp=[norm(m.a),norm(m.b)].sort().join('|');paire[kp]=(paire[kp]||0)+1;if(paire[kp]>A.maxMemeAdv){if(x===s)hors.push(m.id);return}
      [w,l].forEach(n=>{J[n]=J[n]||{pts:0,v:0,d:0,ref:0};if(P[n]==null)P[n]=0});
      const gn=G26.atpGain(rk[w]||L.length,rk[l]||L.length);if(x===s)gain[m.id]=gn;J[w].pts+=gn;J[w].v++;J[l].pts+=A.perdu;J[l].d++});
    Object.entries(R()).forEach(([k,nb])=>{const [cc,ss,nn]=k.split('|');if(cc===norm(c)&&+ss===x){const n=L.find(y=>norm(y)===nn)||nn;J[n]=J[n]||{pts:0,v:0,d:0,ref:0};J[n].ref+=nb;J[n].pts+=A.refus*nb}});
    Object.entries(J).forEach(([n,j])=>P[n]=(P[n]||0)+j.pts);
    if(x===s){jour=J;break}
  }
  if(!depart)depart=Object.assign({},P);
  if(!rangG)rangG=G26.rangsG(L,depart,absents(c,s),[]);
  const total={};Object.keys(Object.assign({},depart,P)).forEach(n=>total[n]=(depart[n]||0)+((jour[n]||{}).pts||0));
  const noms=L.length?L:Object.keys(total);
  return {depart,jour,total,rangD:G26.rangs(noms,depart),rangT:G26.rangs(noms,total),depart0:G26.sansPoint(depart),rangG,abs:absents(c,s),hors,doub,gain,noms};
}
// Points de départ et absents de la séance s, celle que le QR de la classe ouvre (les matchs déjà joués ce jour-là n'y sont pas)
function pourQR(c,s){
  const K=classement(c,s),p={};Object.entries(K.depart).forEach(([n,v])=>{if(v)p[n]=v});
  const o={s,p};if(K.abs.length)o.ab=K.abs;return o;
}

/* ---------- Onglet ATP ---------- */
let AUTO=null,GRAND=false;
const sansRg=(K,n)=>K.depart0&&!K.total[n]; // 1re séance : pas de rang tant que l'élève n'a pas marqué
function tableau(c,s,K,grand){
  const ord=K.noms.slice().sort((x,y)=>K.rangT[x]-K.rangT[y]);
  const fl=n=>{const d=K.rangD[n]-K.rangT[n];return K.depart0?'':d>0?`<span style="color:var(--vert)">▲${d}</span>`:d<0?`<span style="color:var(--alerte)">▼${-d}</span>`:'='};
  return `<div class="tablewrap"><table class="cl${grand?' atpg':''}"><thead><tr><th>Rang</th><th>Joueur</th><th>Départ</th><th>Aujourd’hui</th><th>Total</th><th>V-D</th><th></th><th>Palier</th>${grand?'':'<th>Refus</th>'}</tr></thead><tbody>
  ${ord.map(n=>{const j=K.jour[n]||{pts:0,v:0,d:0,ref:0};return `<tr><td><b>${sansRg(K,n)?'–':K.rangT[n]}</b></td><td>${esc(grand?G26.court(n):n)}</td><td>${(K.depart[n]||0).toLocaleString('fr')}</td><td>${j.pts?'+'+j.pts.toLocaleString('fr'):'—'}</td><td><b>${(K.total[n]||0).toLocaleString('fr')}</b></td><td>${j.v}-${j.d}</td><td>${fl(n)}</td><td>${(p=>p.ic+' '+p.n)(palier(K.total[n]||0))}</td>
  ${grand?'':`<td style="white-space:nowrap"><button class="bt mini" type="button" data-act="atpref" data-n="${esc(n)}" data-v="1" title="Match refusé : ${A.refus} points">−2</button>${j.ref?` <button class="bt mini" type="button" data-act="atpref" data-n="${esc(n)}" data-v="-1" title="Annuler un refus">↶ ${j.ref}</button>`:''}</td>`}</tr>`}).join('')}</tbody></table></div>`;
}
/* ---------- Matchs de la séance : voir, corriger, supprimer (25/12/2026) ---------- */
const RAPIDE=45;   // secondes : un match en 11 points saisi plus vite n'a sans doute pas été joué sous les yeux de l'arbitre
let EDIT=null;     // match en cours de correction
const scoreM=m=>Math.max(m.sa,m.sb)+'-'+Math.min(m.sa,m.sb),gagne=m=>m.sa>m.sb?[m.a,m.b]:[m.b,m.a];
function signaux(m,K,D){ // [texte, à vérifier ?]
  const F=[],d=G26.atpDuree(m);if(m.x)return [['supprimé',0]];
  if(D[m.id]&&D[m.id].sur)F.push(['déjà saisi sur un autre téléphone : compté une seule fois',0]);
  else if(D[m.id])F.push(['un autre match des mêmes joueurs a été saisi au même moment, avec un autre score',1]);
  if(K.hors.includes(m.id))F.push([(A.maxMemeAdv+1)+'e match ou plus contre le même adversaire : 0 point',0]);
  if(!m.ok&&d!=null&&d<RAPIDE)F.push(['saisi en '+d+' s : vraiment joué ?',1]);
  if(m.cor){const o=m.o||{};F.push(['corrigé (avant : '+(o.a!==m.a||o.b!==m.b?prenom(gagne(o)[0])+' bat '+prenom(gagne(o)[1])+' ':'')+scoreM(o)+(o.a===m.a&&o.b===m.b&&(o.sa>o.sb)!==(m.sa>m.sb)?' pour l’autre joueur':'')+')',0])}
  return F}
function matchsSeance(c,s,K){const D=G26.atpDoublons(valides(c));
  return deClasse(c).filter(m=>m.seance===s).sort((a,b)=>b.ts-a.ts).map(m=>{const F=signaux(m,K,D);return {m,F,v:F.some(f=>f[1]),dbl:!!(D[m.id]&&D[m.id].sur&&!m.x)}})}
function listeMatchs(c,s,K,T){
  if(!T.length)return '';
  const L=(DB.classesL[c]||{}).eleves||[],opt=v=>(L.includes(v)?L:[v].concat(L)).map(n=>`<option${n===v?' selected':''}>${esc(n)}</option>`).join('');
  const h=m=>m.ts>1e9?new Date(m.ts*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
  return `<section class="carte" id="atp-liste"><h3>Matchs de la séance ${s}</h3>
  <p class="small muted" style="margin-top:0">Le plus récent en haut. Une correction ou une suppression vaut pour le classement, la note et la séance suivante ; elle reste même si les téléphones renvoient le match.</p>
  <div class="tablewrap"><table class="cl atpm"><thead><tr><th>Heure</th><th>Match</th><th>Score</th><th>Points</th><th></th></tr></thead><tbody>
  ${T.map(({m,F,v,dbl})=>{const [w,l]=gagne(m);
    if(EDIT===m.id)return `<tr class="edit"><td>${h(m)}</td><td colspan="4"><div class="rangee">
      <select id="atpc-a" aria-label="Joueur 1">${opt(m.a)}</select><input id="atpc-sa" type="number" inputmode="numeric" min="0" max="11" value="${m.sa}" aria-label="Score du joueur 1"><b>–</b>
      <input id="atpc-sb" type="number" inputmode="numeric" min="0" max="11" value="${m.sb}" aria-label="Score du joueur 2"><select id="atpc-b" aria-label="Joueur 2">${opt(m.b)}</select>
      <button class="bt mini noir" type="button" data-act="atpcok">Enregistrer</button><button class="bt mini" type="button" data-act="atpcnon">Annuler</button></div></td></tr>`;
    return `<tr class="${m.x?'sup':v?'voir':''}"><td>${h(m)}</td><td><b>${esc(w)}</b> bat ${esc(l)}<br><small class="muted">${m.arb?'arbitre : '+esc(m.arb):'sans arbitre'}</small>${F.map(f=>`<br><small class="sig${f[1]?' v':''}">${f[1]?'⚠ ':''}${esc(f[0])}</small>`).join('')}</td>
      <td><b>${scoreM(m)}</b></td><td>${m.x||K.gain[m.id]==null?'0':'+'+fr(K.gain[m.id])+' / +'+fr(A.perdu)}</td>
      <td class="act">${m.x?`<button class="bt mini" type="button" data-act="atpcret" data-v="${esc(m.id)}">↩ Rétablir</button>`:`${v||dbl?`<button class="bt mini" type="button" data-act="atpcvu" data-v="${esc(m.id)}">✓ ${dbl?'Compter les deux':'C’est bon'}</button> `:''}<button class="bt mini" type="button" data-act="atpced" data-v="${esc(m.id)}">✏️ Corriger</button> <button class="bt mini danger" type="button" data-act="atpcsup" data-v="${esc(m.id)}">Supprimer</button>`}</td></tr>`}).join('')}
  </tbody></table></div></section>`;
}
function vATP(){
  const c=classeL();if(!c)return '<h2>Tournoi ATP</h2><p class="muted">Choisis une classe.</p>';
  const s=DB.seance||1,K=classement(c,s),T=matchsSeance(c,s,K),nb=T.filter(x=>!x.m.x).length-K.doub.length,nv=T.filter(x=>x.v).length,g=gristDoc();if(EDIT&&!T.some(x=>x.m.id===EDIT))EDIT=null;
  return `<h2>Tournoi ATP · ${esc(c)}</h2>
  <div class="rangee noprint"><label class="small">Séance <select id="atp-s">${Array.from({length:12},(_,i)=>i+1).map(i=>`<option${i===s?' selected':''}>${i}</option>`).join('')}</select></label>
  ${g?`<button class="bt" type="button" data-act="atplire">↻ Actualiser depuis Grist</button><label class="small"><input type="checkbox" id="atp-auto"${AUTO?' checked':''}> toutes les 10 s</label>`:'<span class="small muted">Pas de Grist : les matchs arrivent avec les séances (Importer).</span>'}
  <button class="bt orange" type="button" data-act="atpborne">📷 Mode borne (tablette sur trépied)</button><button class="bt" type="button" data-act="atpgrand">⛶ Plein écran sans caméra</button>
  ${T.length?`<button class="bt" type="button" data-act="atpliste">📋 Voir ou corriger les matchs (${nb})</button>`:''}</div>
  ${nv?`<p class="avert small">⚠ ${nv} match${nv>1?'s':''} à vérifier. <button class="bt mini" type="button" data-act="atpliste">Voir</button></p>`:''}
  <p class="small muted">Mode borne : le tableau en grand et la caméra allumée à côté. Après chaque match, l’arbitre y montre le QR affiché par son téléphone ; le classement et les effets se mettent à jour, même sans internet. Branche la tablette sur secteur. <b>Borne sur une autre tablette que la tienne</b> : ouvre l’outil prof dessus, lance le mode borne (onglet Classes si elle est vide) et montre-lui le <b>QR d’inscription</b> de la classe (bouton « 📋 Nouveau téléphone ? » sous le QR du jour) : elle reçoit la liste, le classement de départ, les paliers et les avatars.</p>
  <p class="small muted">${nb} match${nb>1?'s':''} reçu${nb>1?'s':''} pour la séance ${s}${DB.atpLu&&g?' · Grist lu à '+new Date(DB.atpLu).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):''}. Barème d’Arnaud : de ${fr(A.dessous[4])} à ${fr(A.dessus[4])} points selon l’écart de rang au début de la séance, ${fr(A.perdu)} pour une défaite, ${A.refus} pour un refus.</p>
  <p class="small${K.abs.length?'':' muted'}">${K.abs.length?`<b>Absents ou dispensés (onglet Appel, séance ${s}) :</b> ${K.abs.map(n=>esc(prenom(n))).join(', ')}. Ils ne comptent pas dans l’écart de rang.`:`Règle des absents : les élèves notés absents ou dispensés dans l’onglet <b>Appel</b> (séance ${s}) ne comptent pas dans l’écart de rang. Fais l’appel <b>avant</b> de montrer le QR de démarrage pour que les téléphones le sachent.`} À points égaux, rang égal.</p>
  ${K.hors.length?`<p class="avert small">⚠ ${K.hors.length} match${K.hors.length>1?'s':''} hors règlement (3e match ou plus contre le même adversaire) : ${K.hors.map(id=>{const m=M()[id];return m?esc(prenom(m.a))+' – '+esc(prenom(m.b)):''}).join(', ')}. Non compté${K.hors.length>1?'s':''}.</p>`:''}
  <section class="carte">${tableau(c,s,K,false)}</section>
  ${listeMatchs(c,s,K,T)}
  <p class="small">Paliers (points cumulés) : 🥈 Argent dès <input type="number" class="g6pal" data-atppal="0" value="${seuils()[0]}" min="1">, 🥇 Or dès <input type="number" class="g6pal" data-atppal="1" value="${seuils()[1]}" min="1">, 💎 Diamant dès <input type="number" class="g6pal" data-atppal="2" value="${seuils()[2]}" min="1"> <span class="muted">(à ajuster après la 1re séance)</span></p>
  <p class="small muted">Le classement de départ de la séance suivante part dans le QR de démarrage (onglet Classes) : fais-le rescanner en début de cours pour que les téléphones l’affichent.</p>`;
}
/* ---------- Paliers (seuils de points cumulés, réglables) ---------- */
const PALIERS=[['br','🥉','BRONZE'],['ar','🥈','ARGENT'],['or','🥇','OR'],['dia','💎','DIAMANT']];
const seuils=()=>Array.isArray(DB.atpPal)&&DB.atpPal.length===3?DB.atpPal:[10,20,30];
function palier(p){const S=seuils();const i=p>=S[2]?3:p>=S[1]?2:p>=S[0]?1:0;const bas=i?S[i-1]:0,haut=S[i];
  return {i,k:PALIERS[i][0],ic:PALIERS[i][1],n:PALIERS[i][2],xp:i===3?100:Math.max(0,Math.min(100,Math.round(100*(p-bas)/(haut-bas))))}}
// Série en cours (victoires d'affilée dans la séance, matchs comptés seulement)
function combos(c,s,K){const C={};valides(c).filter(m=>m.seance===s&&K.gain[m.id]!=null).sort((a,b)=>a.ts-b.ts).forEach(m=>{const w=m.sa>m.sb?m.a:m.b,l=w===m.a?m.b:m.a;C[w]=(C[w]||0)+1;C[l]=0});return C}
const fr=v=>(+v||0).toLocaleString('fr');
const avDe=(c,n,px)=>window.G26AV?G26AV.html(((DB.avatars||{})[norm(c)+'|'+norm(n)]||{}).id,n,px):'';
const ordinal=r=>{const d=r%10,c=r%100;return r+(c>10&&c<14?'TH':d===1?'ST':d===2?'ND':d===3?'RD':'TH')};

/* ---------- Plein écran façon borne d'arcade ---------- */
let VUS=null,FILE=[],EN_COURS=false,AVANT={},BORNE=false; // BORNE : caméra allumée
/* 25/12/2026 : mise en page calculée pour l'écran et l'effectif. La caméra a sa propre bande (à gauche en paysage, en bas
   en portrait), avec les derniers matchs : elle ne cache plus ni les rangs ni les effets. Classe nombreuse (« serre ») :
   lignes sur deux niveaux, nom et points en gros, palier et mouvement en dessous. car = nombre de lettres du nom à loger. */
function mise(nb,car){
  const W=innerWidth,H=innerHeight,pay=W>=H,g=Math.max(8,Math.round(Math.min(W,H)*.018)),tete=Math.round(Math.max(52,Math.min(92,H*.085))),bas=Math.round(Math.max(36,Math.min(56,H*.052)));
  const lc=!BORNE?0:pay?Math.round(Math.max(200,Math.min(380,W*.22))):Math.round(Math.max(220,Math.min(380,W*.36))),hc=lc?Math.round(lc*.75)+48:0;
  const Z=!lc?{x:g,y:tete,w:W-2*g,h:H-tete-bas-g}:pay?{x:lc+2*g,y:tete,w:W-lc-3*g,h:H-tete-g}:{x:g,y:tete,w:W-2*g,h:H-tete-hc-2*g};
  const der=!lc?null:pay?{x:g,y:tete,w:lc,h:H-tete-hc-2*g}:{x:lc+2*g,y:H-hc-g,w:W-lc-3*g,h:hc};
  const nom=car*.6,T={grand:[2.7+1.9+nom+3.1+2.2+4+5.4+5.4,1.55],moyen:[2.7+1.9+nom+3.1+2.2+3.5+5.4,1.55],serre:[2.7+1.9+nom+3.1+2.4,1.85]},R={};
  Object.entries(T).forEach(([t,[em,hl]])=>{for(let col=1;col<=3;col++){const n=Math.ceil(Math.max(nb,1)/col),cw=(Z.w-20-(col-1)*20)/col,lh=(Z.h-10)/(n+.9),fs=Math.min(34,lh/hl,cw/em);
    if(!R[t]||fs>R[t].fs)R[t]={t,col,n,fs,lh:Math.min(lh,fs*hl*1.35)}}});
  const bon=x=>x.fs>=24||x.fs>=R.serre.fs*.88;
  return Object.assign({lc,hc,g,tete,bas,pay,Z,der},bon(R.grand)?R.grand:bon(R.moyen)?R.moyen:R.serre);
}
const boite=b=>`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
function placerCam(E){const z=document.getElementById('borne-cam');if(z&&E.lc)z.style.cssText=`left:${E.g}px;bottom:${E.g}px;width:${E.lc}px`}
function peindreGrand(){
  let z=document.getElementById('atp-plein');document.documentElement.classList.toggle('borne-on',GRAND);if(!GRAND){if(z)z.remove();VUS=null;FILE=[];return}
  if(!z){z=document.createElement('div');z.id='atp-plein';document.body.appendChild(z)}
  const c=classeL(),s=DB.seance||1,liste_=c?DB.classesL[c].eleves||[]:[];
  const tete=(E,t)=>`<div class="ar-sun"></div><div class="ar-grid"></div>
  <div class="ar-hd" style="height:${E.tete}px"><h1>TOURNOI ATP · HIGH SCORES</h1>${t}<button class="bt mini" type="button" data-act="atpgrand">Fermer</button></div>`;
  if(!liste_.length&&!valides(c||'').length){ // tablette neuve : rien à afficher tant qu'elle n'a pas la classe
    const E=mise(12,10);z.innerHTML=tete(E,'')+`<div class="ar-att" style="${boite(E.Z)}"><div><b>${BORNE?'MONTRE LE QR D’INSCRIPTION':'AUCUNE CLASSE'}</b>
      <p>${BORNE?'Sur la tablette du professeur : <u>Classes</u> → <u>QR de démarrage</u> → <u>📋 Nouveau téléphone ? QR d’inscription</u>.<br>La borne reçoit la liste et le classement, puis les élèves peuvent montrer leurs matchs.':'Importe une classe ou lance le mode borne.'}</p></div></div><div class="ar-scan"></div>`;
    VUS=null;placerCam(E);return}
  const K=classement(c,s),CB=combos(c,s,K),NC=G26.courts(K.noms),court=n=>(NC[n]||G26.court(n)).toUpperCase();
  const fxAvant=(document.getElementById('ar-fx')||{}).innerHTML||'';
  const ms=valides(c).filter(m=>m.seance===s&&!K.doub.includes(m.id)).sort((a,b)=>b.ts-a.ts);
  // nouveaux matchs depuis le dernier affichage → effets
  const rangsVus=()=>Object.fromEntries(K.noms.map(n=>[n,sansRg(K,n)?K.noms.length+1:K.rangT[n]]));
  if(VUS===null){VUS=new Set(ms.map(m=>m.id));AVANT=rangsVus()}
  else ms.slice().reverse().forEach(m=>{if(!VUS.has(m.id)){VUS.add(m.id);FILE.push(m)}});
  const ord=K.noms.slice().sort((x,y)=>K.rangT[x]-K.rangT[y]),nb=ord.length,lg=ord.map(n=>court(n).length).sort((a,b)=>a-b);
  const E=mise(nb,Math.max(8,Math.min(13,lg[Math.floor(nb*.85)]||8))),serre=E.t==='serre';
  const ligne=n=>{const r=K.rangT[n],P=palier(K.total[n]||0),un=r===1&&!sansRg(K,n),d=K.depart0?0:K.rangD[n]-r,nouv=(K.total[n]||0)>0&&(AVANT[n]||r)-r>0;
    const mv=un?'👑':d>0?'<b class="up">▲'+d+'</b>':d<0?'<b class="dn">▼'+(-d)+'</b>':'=',extra=CB[n]>=2?`<span class="cb">COMBO×${CB[n]}</span>`:nouv?'<span class="new">NEW!</span>':'';
    return `<div class="ar-row${un?' r1':''}"><span class="rk">${sansRg(K,n)?'–':ordinal(r)}</span><span class="ar-av">${avDe(c,n,64)}</span>`+(serre
      ?`<span class="nm"><b class="no">${esc(court(n))}</b><span class="l2">${P.ic} ${mv} ${extra}</span></span><span class="pt">${fr(K.total[n])}</span>`
      :`<span class="nm"><b class="no">${esc(court(n))}</b>${extra}</span><span class="tier ${P.k}">${P.ic} ${P.n}</span>${E.t==='grand'?`<span class="xp"><i style="width:${P.xp}%"></i></span>`:''}<span class="pt">${fr(K.total[n])}</span><span class="mv">${mv}</span>`)+'</div>'};
  const entete=`<div class="ar-row h"><span>RANG</span><span></span><span>JOUEUR</span>${serre?'':'<span>PALIER</span>'+(E.t==='grand'?'<span>XP</span>':'')}<span class="pt">PTS</span>${serre?'':'<span></span>'}</div>`;
  const cols=Array.from({length:E.col},(_,i)=>ord.slice(i*E.n,(i+1)*E.n)).filter(L=>L.length),res=m=>{const [w,l]=gagne(m);return [esc(court(w)),esc(court(l)),scoreM(m),fr(K.gain[m.id]||0)]};
  z.innerHTML=tete(E,`<span class="live">● ${gristDoc()?'LIVE':'SCORES'} · ${esc(c)} · S${s}</span>`)+`
  <div class="ar-tb t-${E.t}" style="${boite(E.Z)};--fs:${E.fs.toFixed(1)}px;--lh:${E.lh.toFixed(1)}px;grid-template-columns:repeat(${cols.length},minmax(0,1fr))">${cols.map(L=>`<div class="ar-col">${entete}${L.map(ligne).join('')}</div>`).join('')}</div>
  ${E.der?`<div class="ar-der" style="${boite(E.der)}"><h2>DERNIERS MATCHS</h2>${ms.length?ms.slice(0,Math.max(1,Math.floor((E.der.h-40)/58))).map(m=>{const [w,l,sc,g]=res(m);return `<p><b>${w}</b> ${sc}<br><span>BAT ${l} · +${g} XP</span></p>`}).join(''):'<p><span>EN ATTENTE DES PREMIERS MATCHS…</span></p>'}</div>`
    :`<div class="ar-tick" style="height:${E.bas}px">${ms.slice(0,6).map(m=>{const [w,l,sc,g]=res(m);return `▶ ${w} BAT ${l} ${sc} +${g} XP`}).join(' ')||'▶ EN ATTENTE DES PREMIERS MATCHS… INSERT COIN'}</div>`}
  <div class="ar-scan"></div><div id="ar-fx" style="${E.lc?(E.pay?`left:${E.lc+E.g}px`:`bottom:${E.hc+E.g}px`):''};--fw:${E.lc&&E.pay?innerWidth-E.lc-E.g:innerWidth}px"></div>`;
  // aucun nom coupé, quelle que soit la police de l'appareil : l'étiquette saute d'abord, puis le nom rétrécit
  z.querySelectorAll('.ar-row:not(.h) .nm').forEach(q=>{const no=q.querySelector('.no'),x=q.querySelector(':scope>.cb,:scope>.new');if(x&&q.scrollWidth>q.clientWidth)x.remove();
    const k=q.clientWidth/no.scrollWidth;if(k<1)no.style.fontSize=(k*.98).toFixed(3)+'em'});
  placerCam(E);document.getElementById('ar-fx').innerHTML=fxAvant;
  AVANT=rangsVus();
  if(!EN_COURS)jouer();
}
let TRZ=null;addEventListener('resize',()=>{if(!GRAND)return;clearTimeout(TRZ);TRZ=setTimeout(peindreGrand,150)});
// Onglet Classes : une tablette qui ne sert que de borne n'a rien à importer (l'onglet ATP n'existe qu'avec une classe GAREEPS 2026)
const carteBorne=()=>`<section class="carte rangee" style="justify-content:space-between"><span>📷 <b>Cette tablette sert de borne ATP ?</b> <span class="small muted">Rien à importer.</span></span><button class="bt" type="button" data-act="atpborne">Mode borne</button></section>`;
const attendre=t=>new Promise(r=>setTimeout(r,t));
async function jouer(){
  EN_COURS=true;
  while(FILE.length&&GRAND){
    const m=FILE.shift(),c=classeL(),s=DB.seance||1,K=classement(c,s),CB=combos(c,s,K),nb=K.noms.length,NC=G26.courts(K.noms),court=n=>NC[n]||G26.court(n);
    const w=m.sa>m.sb?m.a:m.b,l=w===m.a?m.b:m.a,rW=K.rangG[w]||nb,rL=K.rangG[l]||nb,gain=G26.atpGain(rW,rL);
    const boss=(rL===1&&(K.depart[l]||0)>0)||rW-rL>=3,serre=Math.abs(m.sa-m.sb)<=2;const FX=h=>{const f=document.getElementById('ar-fx');if(f)f.innerHTML=h};if(!document.getElementById('ar-fx'))break;
    const W=esc(court(w).toUpperCase()),L=esc(court(l).toUpperCase()),sc=`${Math.max(m.sa,m.sb)}-${Math.min(m.sa,m.sb)}`;
    if(K.hors.includes(m.id)){bip(false);FX(`<div class="ar-ov"><div><div class="bt" style="color:#ff2fd0">HORS RÈGLEMENT</div><div class="qui">${W} – ${L} <span>${sc}</span></div><p style="font:700 clamp(16px,2.6vh,30px) 'Courier New',monospace;color:#fff">3e MATCH CONTRE LE MÊME ADVERSAIRE AUJOURD’HUI : 0 POINT</p></div></div>`);await attendre(3500);FX('');await attendre(300);continue}
    const cont=`<div class="ar-cont"><div class="ar-cav">${avDe(c,l,72)}</div><div class="t">CONTINUE ? ▶ YES</div><p>${esc(court(l))} a tout donné${serre?` : ${sc}, à ${Math.abs(m.sa-m.sb)} point${Math.abs(m.sa-m.sb)>1?'s':''} !`:'.'}</p><div class="g">+${fr(A.perdu)} XP · BONUS COURAGE 💪</div></div>`;
    if(boss){
      const etoiles=['7%;top:16%','88%;top:20%','12%;top:72%','84%;top:74%','48%;top:6%','30%;top:84%'].map((p,i)=>`<span class="star" style="left:${p};animation-delay:${i*.15}s">${['⭐','🌟','✨'][i%3]}</span>`).join('');
      FX(`<div class="ar-ov boss"><div><div class="bt">BOSS VAINCU !</div>
      <div class="vs"><div class="pc gw"><div class="ar-big">${avDe(c,w,120)}</div><small>PLAYER · ${ordinal(rW)}</small><b>${W}</b><div class="hp"><i style="width:${Math.round(100*Math.max(m.sa,m.sb)/11)}%;background:#4ade80"></i></div></div><span class="vsx">VS</span>
      <div class="pc gl"><div class="ar-big ko">${avDe(c,l,120)}</div><small>BOSS · ${ordinal(rL)}${rL===1?' 👑':''}</small><b>${L}</b><div class="hp"><i class="vide"></i></div></div></div>
      <div class="gain">+${fr(gain)} XP</div><div class="lvup">★ RANK UP · ${ordinal(K.rangT[w])} ★</div></div>${etoiles}</div>`);
      await attendre(4200);
    }else{
      const pieces=Array.from({length:9},(_,i)=>`<span class="coin" style="left:${12+i*9}%;animation-delay:${(i%4)*.12}s">★</span>`).join('');
      FX(`<div class="ar-ov vic"><div><div class="ar-big saut">${avDe(c,w,150)}</div><div class="bt">VICTOIRE !</div><div class="qui">${W} <span>${sc} · CONTRE ${L}</span></div>
      <div class="gain">+${fr(gain)} XP</div>${CB[w]>=2?`<div class="combo">COMBO ×${CB[w]} 🔥</div>`:''}</div>${pieces}</div>`);
      await attendre(2600);
    }
    FX(cont);await attendre(2000);FX('');await attendre(300);
  }
  EN_COURS=false;
}
/* ---------- Mode borne : tablette sur trépied, caméra allumée, l'arbitre scanne le QR du match ---------- */
let CAM=null; // {stream,video,timer,face,dernier,dernierT,wake}
function bip(ok){try{const A=new (window.AudioContext||window.webkitAudioContext)(),o=A.createOscillator(),g=A.createGain();o.type='square';o.frequency.value=ok?880:220;g.gain.value=.06;o.connect(g);g.connect(A.destination);o.start();
  if(ok)o.frequency.setValueAtTime(1320,A.currentTime+.08);o.stop(A.currentTime+(ok?.18:.3));setTimeout(()=>A.close(),500)}catch(e){}}
function msgCam(t,ok){const m=document.querySelector('#borne-cam .bc-msg');if(!m)return;m.textContent=t;m.className='bc-msg'+(ok===true?' ok':ok===false?' err':'');clearTimeout(msgCam.t);msgCam.t=setTimeout(()=>{m.textContent='Montre le QR de ton match ici';m.className='bc-msg'},3500)}
async function lu(txt){
  const q=await TTQR.decoder(txt),c=classeL();
  if(q.t!=='C'&&!c)throw new Error('Montre d’abord le QR d’inscription de la classe.');
  if(q.t!=='C'&&q.c&&norm(q.c)!==norm(c))throw new Error('QR de la classe '+q.c+' : la borne affiche '+c+'.');
  if(q.t==='A'){const L=q.m||[],neufs=L.filter(x=>!M()[x[0]]);depuisQR(q);
    if(+q.s!==(DB.seance||1)&&neufs.length){DB.seance=+q.s}sauver();
    if(!neufs.length){const sup=L.length&&L.every(x=>M()[x[0]].x);msgCam(sup?'Match supprimé par le professeur':'Déjà compté ✓',!sup);bip(!sup);return}
    const K=classement(c,DB.seance),dbl=neufs.filter(x=>K.doub.includes(x[0])).length;
    if(dbl===neufs.length)msgCam('Match déjà saisi sur un autre téléphone : compté une seule fois',null);
    else msgCam(neufs.length-dbl>1?neufs.length-dbl+' matchs ajoutés':'Match ajouté !',true);
    bip(true);peindreGrand();return}
  if(q.t==='C'){ // QR d'inscription (ou QR du jour, si la liste est déjà là) : alimente une tablette borne qui n'est pas celle du prof
    const L=DB.classesL[q.c]||{eleves:[],lien:''},el=q.l||L.eleves;
    if(!el.length)throw new Error('C’est le QR du jour. Montre le QR d’inscription (bouton « 📋 Nouveau téléphone ? » dessous).');
    const d=G26.deQR(el,q,window.G26AV?G26AV.AV.map(a=>a.id):null);if(d&&!d.liste)throw new Error('La liste de la classe a changé : montre le QR d’inscription.');
    L.eleves=el;if(q.pa)L.pa=q.pa;if(q.pal)L.pal=q.pal;if(q.pp)L.pp=q.pp;DB.classesL[q.c]=L;if(q.ap)DB.atpPal=q.ap;
    const at=(d&&d.atp)||q.atp,av=(d&&d.av)||q.avs;
    if(at){DB.atpBase=DB.atpBase||{};const nc=norm(q.c);delete DB.atpBase[nc];DB.seance=at.s;
      // déjà la même chose ici (tablette du prof) : on garde le calcul direct, qui suit les corrections
      const K=classement(q.c,at.s),ab=at.ab||[];if(!(el.every(n=>(K.depart[n]||0)===(+at.p[n]||0))&&ab.length===K.abs.length&&ab.every(n=>K.abs.includes(n))))DB.atpBase[nc]=at}
    if(av){const AVS=DB.avatars||(DB.avatars={});Object.entries(av).forEach(([n,id])=>{const k=norm(q.c)+'|'+norm(n);if(!AVS[k])AVS[k]={id,ts:0}})}
    DB.classe=q.c;sauver();VUS=null;peindreGrand();msgCam('Classe '+q.c+' chargée : '+el.length+' élèves'+(at?', séance '+at.s:''),true);bip(true);return}
  if(q.t==='V'){const AVS=DB.avatars||(DB.avatars={});AVS[norm(c)+'|'+norm(q.e)]={id:q.av,ts:q.ts||0};sauver();
    msgCam('Avatar de '+G26.court(q.e)+' : '+((window.G26AV&&G26AV.parId[q.av])||{n:q.av}).n,true);bip(true);peindreGrand();return}
  throw new Error('Ce QR n’est pas un match ATP.');
}
async function camDemarrer(face){
  camArreter();
  const z=document.createElement('div');z.id='borne-cam';
  z.innerHTML=`<video playsinline muted></video><div class="bc-vis"></div><p class="bc-msg">Montre le QR de ton match ici</p><div class="bc-bt"><button type="button" class="bt mini" data-act="atpcamface" title="Changer de caméra">🔄</button></div>`;
  document.body.appendChild(z);placerCam(mise(12,10));
  const video=z.querySelector('video');CAM={video,face:face||'user',dernier:'',dernierT:0};
  video.classList.toggle('miroir',CAM.face==='user');
  try{CAM.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:CAM.face,width:{ideal:1920},height:{ideal:1080}},audio:false});video.srcObject=CAM.stream;await video.play().catch(()=>{})}
  catch(e){msgCam('Autorise la caméra dans les réglages du navigateur.',false);return}
  try{CAM.wake=await navigator.wakeLock.request('screen')}catch(e){}
  // même lecteur que le reste de l'outil (eps-lecteur.js) : il lit de plus loin, et le QR d'inscription, plus chargé
  const tic=async()=>{if(!CAM)return;
    const t=window.EPSLecteur?await EPSLecteur.lire(video):null;
    if(CAM&&t&&(t!==CAM.dernier||Date.now()-CAM.dernierT>5000)){CAM.dernier=t;CAM.dernierT=Date.now();try{await lu(t)}catch(x){msgCam(x.message||String(x),false);bip(false)}}
    if(CAM)CAM.timer=setTimeout(tic,200)};
  tic();
}
function camArreter(){if(!CAM&&!document.getElementById('borne-cam'))return;if(CAM){clearTimeout(CAM.timer);if(CAM.stream)CAM.stream.getTracks().forEach(t=>t.stop());try{CAM.wake&&CAM.wake.release()}catch(e){}}CAM=null;const z=document.getElementById('borne-cam');if(z)z.remove()}

async function tic(){const c=classeL();if(!c)return;try{await lireGrist(c)}catch(e){}envoyerRefus(c);if(GRAND)peindreGrand();else if(DB.vue==='atp'&&!EDIT)rendre()}

/* ---------- Réglage du lien Grist (onglet Classes) ---------- */
function reglage(){
  return `<section class="carte"><h3>🥇 Tournoi ATP en direct (Grist)</h3>
  <p class="small muted" style="margin-top:0">Un seul document Grist pour toutes les classes, partagé en « Accès public : éditeur ». Seuls le prénom et l’initiale du nom y sont écrits. Le lien part dans le QR de démarrage des classes en GAREEPS 2026 ; il n’est jamais affiché aux élèves.</p>
  <input type="url" id="atp-gr" value="${esc(DB.gristATP||'')}" placeholder="https://grist.numerique.gouv.fr/o/docs/…/ATP-TT"></section>`;
}

/* ---------- Évènements ---------- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='atplire'){e.stopImmediatePropagation();try{const n=await lireGrist(classeL());journal('Grist : '+n+' nouveau(x) match(s) ATP')}catch(x){alert(x.message)}rendre();return}
  if(a==='atpgrand'){e.stopImmediatePropagation();GRAND=!GRAND;BORNE=false;if(!GRAND)camArreter();peindreGrand();if(!GRAND){const k=classeL();if(DB.vue==='classes'&&k&&window.G6P&&G6P.estG26(k))DB.vue='atp';rendre()}if(GRAND&&gristDoc()&&!AUTO){AUTO=setInterval(tic,10000);tic()}return}
  if(a==='atpborne'){e.stopImmediatePropagation();GRAND=true;BORNE=true;peindreGrand();camDemarrer('user');if(gristDoc()&&!AUTO){AUTO=setInterval(tic,10000);tic()}return}
  if(a==='atpcamface'){e.stopImmediatePropagation();camDemarrer(CAM&&CAM.face==='user'?'environment':'user');return}
  if(a==='atpliste'){e.stopImmediatePropagation();const z=document.getElementById('atp-liste');if(z)z.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(a.slice(0,4)==='atpc'&&a!=='atpcamface'){e.stopImmediatePropagation();const m=M()[b.dataset.v||EDIT],y=window.scrollY,fin=()=>{sauver();rendre();window.scrollTo(0,y);suivreGrist()};
    if(a==='atpcnon'||!m){EDIT=null;rendre();window.scrollTo(0,y);return}
    if(a==='atpced'){EDIT=m.id;rendre();window.scrollTo(0,y);return}
    if(a==='atpcsup'){m.x=1;fin();return}
    if(a==='atpcret'){delete m.x;fin();return}
    if(a==='atpcvu'){m.ok=1;fin();return}
    if(a==='atpcok'){const v=i=>document.getElementById('atpc-'+i).value,n={a:v('a'),b:v('b'),sa:+v('sa'),sb:+v('sb')};
      if(n.a===n.b){alert('Choisis deux joueurs différents.');return}
      if(v('sa')===''||v('sb')===''||Math.max(n.sa,n.sb)!==11||Math.min(n.sa,n.sb)<0||Math.min(n.sa,n.sb)>10||n.sa%1||n.sb%1){alert('Le gagnant a 11 points, le perdant entre 0 et 10.');return}
      const o=m.o||{a:m.a,b:m.b,sa:m.sa,sb:m.sb};Object.assign(m,n);if(['a','b','sa','sb'].every(k=>m[k]===o[k])){delete m.cor;delete m.o}else{m.cor=1;m.o=o}
      EDIT=null;fin();return}
    return}
  if(a==='atpref'){e.stopImmediatePropagation();const k=norm(classeL())+'|'+(DB.seance||1)+'|'+norm(b.dataset.n);R()[k]=Math.max(0,(R()[k]||0)+(+b.dataset.v));if(!R()[k])delete R()[k];sauver();rendre();envoyerRefus(classeL());return}
},true);
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='atp-s'){DB.seance=+t.value;sauver();rendre()}
  if(t.id==='atp-auto'){if(t.checked){AUTO=setInterval(tic,10000);tic()}else{clearInterval(AUTO);AUTO=null}}
  if(t.dataset&&t.dataset.atppal!=null){const S=seuils().slice();S[+t.dataset.atppal]=Math.max(1,+t.value||1);if(!(S[0]<S[1]&&S[1]<S[2])){alert('Les paliers doivent augmenter : ex. 10, 20, 30.');rendre();return}DB.atpPal=S;sauver();rendre()}
  if(t.id==='atp-gr'){const u=t.value.trim();if(u&&!/^https:\/\//.test(u)){alert('Le lien doit commencer par https://');return}DB.gristATP=u;sauver()}
});
const css=document.createElement('style');css.textContent=`
#atp-plein{position:fixed;inset:0;z-index:60;overflow:hidden;background:#07031a;color:#fff;font-family:Archivo,Arial,sans-serif}
#atp-plein .ar-sun{position:absolute;left:50%;top:26vh;width:44vh;height:44vh;margin-left:-22vh;border-radius:50%;background:linear-gradient(#ff2fd0,#ff8a00 60%,#ffe600);opacity:.16;-webkit-mask:repeating-linear-gradient(#000 0 2.4vh,transparent 2.4vh 3.4vh);mask:repeating-linear-gradient(#000 0 2.4vh,transparent 2.4vh 3.4vh)}
#atp-plein .ar-grid{position:absolute;left:-50%;right:-50%;bottom:-6vh;height:44vh;transform:perspective(320px) rotateX(62deg);background:linear-gradient(transparent 0 96%,#ff2fd0 96%) 0 0/100% 6vh,linear-gradient(90deg,transparent 0 97%,#00e5ff 97%) 0 0/8vh 100%;opacity:.42;animation:argr 1.6s linear infinite}
@keyframes argr{to{background-position:0 6vh,0 0}}
#atp-plein .ar-scan{position:absolute;inset:0;background:repeating-linear-gradient(rgba(0,0,0,.18) 0 2px,transparent 2px 4px);pointer-events:none;z-index:20}
.ar-hd{position:relative;z-index:2;display:flex;align-items:center;gap:2vw;padding:0 2vw}
.ar-hd h1{flex:1;margin:0;white-space:nowrap;font:900 clamp(16px,min(4.4vh,3.1vw),48px) "Courier New",monospace;letter-spacing:.06em;color:#fff;text-shadow:0 0 6px #ff2fd0,0 0 20px #ff2fd0}
.ar-hd .live{white-space:nowrap;font:900 clamp(12px,min(2.2vh,1.8vw),22px) "Courier New",monospace;color:#ffe600;text-shadow:0 0 10px #ffe600;animation:arbl 1s steps(2) infinite}
@keyframes arbl{50%{opacity:.25}}
.ar-tb{position:absolute;z-index:2;box-sizing:border-box;display:grid;gap:0 20px;align-content:start;border:2px solid #00e5ff;box-shadow:0 0 14px #00e5ff inset,0 0 14px #00e5ff;border-radius:10px;background:rgba(7,3,26,.78);padding:3px 8px;overflow:hidden}
.ar-col{min-width:0}.ar-row{box-sizing:border-box;height:var(--lh);display:grid;align-items:center;gap:.5em;padding:0 .3em;font:900 var(--fs)/1.05 "Courier New",monospace;border-bottom:1px dashed rgba(0,229,255,.25)}
.t-grand .ar-row{grid-template-columns:2.7em 1.6em minmax(0,1fr) 5em 5em 3.1em 2.2em}.t-moyen .ar-row{grid-template-columns:2.7em 1.6em minmax(0,1fr) 5em 3.1em 2.2em}.t-serre .ar-row{grid-template-columns:2.7em 1.6em minmax(0,1fr) 3.1em}
.ar-row.h{height:calc(var(--lh)*.85);color:#7dd3fc;border-bottom:2px solid rgba(0,229,255,.5)}.ar-row.h>span{font-size:.62em}
.ar-row .rk{color:#ffe600}.ar-row.r1 .rk{text-shadow:0 0 10px #ffe600}.ar-row.r1 .nm{text-shadow:0 0 8px #00e5ff,0 0 18px #00e5ff}
.ar-row .pt{text-align:right}.ar-row .nm{white-space:nowrap;min-width:0}.ar-row .no{display:inline-block;font-weight:900}
.t-serre .nm{display:block}.t-serre .no{display:block;width:max-content}.t-serre .l2{display:block;font:900 .56em/1.2 "Courier New",monospace;color:#c4b5fd;margin-top:.15em}
.ar-der{position:absolute;z-index:2;box-sizing:border-box;overflow:hidden;padding:4px 8px;border-radius:10px;background:rgba(7,3,26,.78);color:#fbcfe8;font:900 clamp(13px,2vh,18px)/1.25 "Courier New",monospace}
.ar-der h2{margin:0 0 6px;font:inherit;color:#ff2fd0;letter-spacing:.05em;text-shadow:0 0 8px #ff2fd0}.ar-der p{margin:0 0 8px;height:50px;overflow:hidden;white-space:nowrap}.ar-der b{color:#fff}.ar-der span{color:#c4b5fd;font-size:.88em;white-space:normal}
.ar-att{position:absolute;z-index:2;display:grid;place-items:center;text-align:center;border:2px solid #00e5ff;border-radius:10px;background:rgba(7,3,26,.78);box-sizing:border-box;padding:3vh 4vw}
.ar-att b{font:900 clamp(24px,5vh,54px) "Courier New",monospace;color:#ffe600;text-shadow:0 0 14px #ffe600}.ar-att p{font:700 clamp(18px,2.8vh,28px)/1.45 Archivo,Arial}
.borne-on .eps-garde{display:none!important}
.ar-row .cb{color:#ff2fd0;text-shadow:0 0 8px #ff2fd0;font-size:.7em}.ar-row .l2 .cb,.ar-row .l2 .new{font-size:1em}.ar-row .new{color:#ffe600;font-size:.6em;animation:arbl 1s steps(2) infinite}
.ar-row .tier{font:900 .5em Archivo,Arial;padding:.35em .6em;border-radius:6px;text-align:center;letter-spacing:.05em;color:#111}
.tier.dia{background:linear-gradient(135deg,#a5f3fc,#6366f1)}.tier.or{background:linear-gradient(135deg,#fde68a,#d97706)}.tier.ar{background:linear-gradient(135deg,#f1f5f9,#94a3b8)}.tier.br{background:linear-gradient(135deg,#fdba74,#9a3412);color:#fff}
.ar-row .xp{height:.5em;border-radius:6px;background:#1e1b4b;overflow:hidden;border:1px solid #6366f1}.ar-row .xp i{display:block;height:100%;background:linear-gradient(90deg,#22d3ee,#a855f7)}
.ar-row .up{color:#4ade80}.ar-row .dn{color:#f87171}
.ar-tick{position:absolute;z-index:2;left:0;right:0;bottom:0;box-sizing:border-box;display:flex;align-items:center;gap:1.5em;padding:0 3vw;background:rgba(255,47,208,.18);border-top:2px solid #ff2fd0;font:900 clamp(12px,2.2vh,22px) "Courier New",monospace;white-space:nowrap;overflow:hidden;color:#fbcfe8}
#ar-fx{position:absolute;inset:0;z-index:15;pointer-events:none}
.ar-ov{position:absolute;inset:0;display:grid;place-items:center;text-align:center;animation:arin .25s ease-out}
@keyframes arin{from{opacity:0;transform:scale(1.15)}to{opacity:1;transform:none}}
.ar-ov.boss{background:radial-gradient(circle,rgba(255,0,80,.35),rgba(7,3,26,.94) 70%)}.ar-ov.vic{background:rgba(7,3,26,.82)}
.ar-ov .bt{font:900 clamp(40px,min(15vh,calc(var(--fw)*.135)),170px)/.9 Archivo,Arial;font-stretch:72%;font-style:italic;color:#ffe600;text-shadow:5px 5px 0 #ff2fd0,10px 10px 0 #00e5ff,0 0 40px #ffe600;transform:rotate(-4deg);animation:arpop .5s cubic-bezier(.2,1.6,.4,1)}
@keyframes arpop{from{transform:rotate(-4deg) scale(.3)}to{transform:rotate(-4deg) scale(1)}}
.ar-ov.vic .bt{color:#4ade80;text-shadow:5px 5px 0 #065f46,0 0 30px #22c55e}
.ar-ov .vs{display:flex;align-items:center;justify-content:center;gap:3vw;margin-top:3vh}
.ar-ov .pc{width:min(calc(var(--fw)*.3),360px);border:3px solid #fff;border-radius:12px;padding:1.4vh 1vw;background:rgba(7,3,26,.85)}
.ar-ov .pc.gw{border-color:#4ade80;box-shadow:0 0 18px #4ade80}.ar-ov .pc.gl{border-color:#ff2fd0;box-shadow:0 0 18px #ff2fd0}
.ar-ov .pc b{display:block;font:900 clamp(20px,4vh,40px) Archivo,Arial}.ar-ov .pc small{font:900 clamp(12px,2vh,20px) "Courier New";color:#7dd3fc}
.ar-ov .hp{height:2.2vh;border:2px solid #fff;border-radius:4px;margin-top:.8vh;background:#3f0d1c}.ar-ov .hp i{display:block;height:100%}
.ar-ov .hp i.vide{width:100%;background:#ff2fd0;animation:arhp 1.4s .4s ease-in forwards}@keyframes arhp{to{width:0}}
.ar-ov .vsx{font:900 clamp(30px,7vh,70px) Archivo;font-style:italic;color:#ff2fd0;text-shadow:0 0 16px #ff2fd0}
.ar-ov .gain{display:inline-block;margin-top:2.4vh;font:900 clamp(30px,7vh,70px) "Courier New";color:#4ade80;text-shadow:0 0 16px #4ade80}
.ar-ov .lvup,.ar-ov .combo{font:900 clamp(18px,4vh,40px) "Courier New";color:#ffe600;margin-top:1vh;text-shadow:0 0 12px #ffe600}.ar-ov .combo{color:#ff2fd0;text-shadow:0 0 14px #ff2fd0}
.ar-ov .qui{font:900 clamp(24px,5.5vh,56px) Archivo;margin-top:2vh}.ar-ov .qui span{color:#7dd3fc;font:900 clamp(14px,3vh,30px) "Courier New"}
.ar-ov .star{position:absolute;font-size:clamp(24px,5vh,54px);animation:arst 1.2s ease-in-out infinite alternate}@keyframes arst{to{transform:scale(1.5) rotate(25deg)}}
.ar-ov .coin{position:absolute;bottom:-10vh;width:5vh;height:5vh;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff7b0,#facc15 45%,#a16207);box-shadow:0 0 10px #facc15;font:900 2.6vh Archivo;color:#713f12;display:grid;place-items:center;animation:arcoin 1.6s ease-out forwards}
@keyframes arcoin{0%{transform:translateY(0)}55%{transform:translateY(-75vh) rotate(200deg)}100%{transform:translateY(-55vh) rotate(360deg);opacity:0}}
.ar-cont{position:absolute;right:3vw;bottom:9vh;width:min(46vw,520px);border:3px solid #a855f7;box-shadow:0 0 18px #a855f7;border-radius:12px;background:rgba(20,8,48,.95);padding:2vh 1.6vw;animation:arin .25s ease-out}
.ar-cont .t{font:900 clamp(18px,3.8vh,40px) "Courier New";color:#e9d5ff;text-shadow:0 0 10px #a855f7}.ar-cont p{font:700 clamp(14px,2.4vh,24px) Atkinson,Arial;color:#ddd6fe;margin:.6vh 0 0}
.ar-cont .g{font:900 clamp(16px,3.2vh,34px) "Courier New";color:#c4b5fd;margin-top:.8vh}
#atp-plein .bt.mini{position:relative;z-index:25}
.t-grand .nm,.t-moyen .nm{display:flex;align-items:center;gap:.35em}.ar-av svg{width:1.6em;height:1.6em;display:block;image-rendering:pixelated}
.ar-big svg{display:block;margin:0 auto .6vh;width:min(16vh,150px);height:min(16vh,150px);image-rendering:pixelated;filter:drop-shadow(0 0 10px rgba(255,255,255,.35))}
.ar-big.ko svg{animation:arko 1.4s .5s forwards}@keyframes arko{to{transform:rotate(90deg) translateY(10%);filter:grayscale(1) brightness(.6)}}
.ar-big.saut svg{width:min(20vh,180px);height:min(20vh,180px);animation:arsaut .5s ease-in-out infinite alternate}@keyframes arsaut{to{transform:translateY(-14%)}}
.ar-cont{display:grid;grid-template-columns:auto 1fr;column-gap:1vw}.ar-cont .ar-cav{grid-row:span 3}.ar-cont .ar-cav svg{width:9vh;height:9vh;image-rendering:pixelated}
#borne-cam{position:fixed;z-index:70;box-sizing:border-box;border:3px solid #ffe600;box-shadow:0 0 18px #ffe600;border-radius:14px;overflow:hidden;background:#000}
#borne-cam video{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}#borne-cam video.miroir{transform:scaleX(-1)}
#borne-cam .bc-vis{position:absolute;left:18%;right:18%;top:10%;aspect-ratio:1;border:3px dashed rgba(255,230,0,.8);border-radius:10px;pointer-events:none}
#borne-cam .bc-msg{display:block;margin:0;padding:6px 8px;font:900 15px "Courier New",monospace;color:#ffe600;background:#07031a;text-align:center}
#borne-cam .bc-msg.ok{color:#07031a;background:#4ade80}#borne-cam .bc-msg.err{color:#fff;background:#dc2626}
#borne-cam .bc-bt{position:absolute;right:6px;top:6px}
.atpm td{vertical-align:top}.atpm td:nth-child(4){white-space:nowrap}.atpm tr.voir td{background:#fff7ed}.atpm tr.sup td{opacity:.6}.atpm tr.sup b,.atpm tr.sup td:nth-child(3){text-decoration:line-through}.atpm .sig{color:var(--repere,#5b6470);font-weight:700}.atpm .sig.v{color:#9a3412}
.atpm .act{white-space:nowrap;text-align:right}.atpm .edit select{max-width:240px;min-height:44px}.atpm .edit input{width:64px;min-height:44px;text-align:center;font-weight:800;font-size:18px}
@media (prefers-reduced-motion:reduce){#atp-plein *{animation:none!important}}`;document.head.appendChild(css);

/* ---------- Fiche élève : ses matchs du tournoi (25/12/2026) ---------- */
function ficheATP(k){
  const c=classeL();if(!c||!window.G6P||!G6P.estG26(c))return '';
  const nom=nomAffiche(k),moi=x=>norm(x)===norm(nom),T=valides(c).filter(m=>moi(m.a)||moi(m.b)).sort((a,b)=>a.seance-b.seance||a.ts-b.ts),arb=comptes(c).filter(m=>moi(m.arb)).length;
  const ref=Object.entries(R()).reduce((t,[x,nb])=>t+(x.startsWith(norm(c)+'|')&&x.split('|')[2]===norm(nom)?nb:0),0);
  if(!T.length&&!arb&&!ref)return '';
  const F=classement(c,999),n=F.noms.find(moi),KS={};let V=0,D=0;
  const lignes=T.map(m=>{const K=KS[m.seance]||(KS[m.seance]=classement(c,m.seance)),[w,l]=gagne(m),g=moi(w),cpt=K.gain[m.id]!=null;if(cpt){if(g)V++;else D++}
    return `<tr><td>${m.seance}</td><td>${g?'<b>bat</b> '+esc(l):'perd contre '+esc(w)}${cpt?'':' <small class="muted">('+(K.doub.includes(m.id)?'saisi deux fois':'3e match ou plus')+' : non compté)</small>'}</td><td>${scoreM(m)}</td><td>${cpt?'+'+fr(g?K.gain[m.id]:A.perdu):'0'}</td></tr>`}).join('');
  return `<section class="carte"><h3>Tournoi ATP</h3><p style="margin-top:0">${n&&!sansRg(F,n)?`<b>${F.rangT[n]}${F.rangT[n]===1?'er':'e'}</b> sur ${F.noms.length} · <b>${fr(F.total[n])}</b> points · `:''}${V} victoire${V>1?'s':''}, ${D} défaite${D>1?'s':''}${ref?` · ${ref} refus`:''}${arb?` · ${arb} match${arb>1?'s':''} arbitré${arb>1?'s':''}`:''}</p>
  ${lignes?`<div class="tablewrap"><table class="cl"><thead><tr><th>Séance</th><th>Match</th><th>Score</th><th>Points</th></tr></thead><tbody>${lignes}</tbody></table></div>`:''}</section>`;
}
if(window.G6P){const f0=G6P.ficheG26;G6P.ficheG26=k=>f0(k)+ficheATP(k)}

window.ATPP={comptes,carteBorne,avatarsClasse:c=>{const o={};Object.entries(DB.avatars||{}).forEach(([k,v])=>{const [cc,n]=k.split('|');if(cc===norm(c)){const x=((DB.classesL[c]||{}).eleves||[]).find(y=>norm(y)===n);if(x)o[x]=v.id}});return Object.keys(o).length?o:undefined},seuils,vATP,reglage,pourQR,depuisFichier,depuisQR,classement,lireGrist,palier,_peindre:()=>peindreGrand(),_lu:t=>lu(t)};
})();
