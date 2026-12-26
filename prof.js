/* =====================================================================
   prof.js — Tennis de table · outil prof
   Récupère les séances des élèves (fichiers JSON, dossier .zip du Nuage,
   QR codes scannés), reconstruit les poules et fait le bilan par élève.
   Données gardées sur cet appareil uniquement (localStorage).
   ===================================================================== */
const AVT=(n,b,c)=>window.EPSAvatar?EPSAvatar(n,b,c):'';

'use strict';
const CLEP='tte-prof-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const axe=k=>GA.axes.find(a=>a.k===k);
// Séance 8, tour 2 de poule = « 8.2 » (le tour 1 garde le numéro de séance)
const labS=x=>{x=+x;return Number.isInteger(x)?String(x):Math.floor(x)+' · tour '+Math.round((x%1)*10)};
const labC=x=>{x=+x;return Number.isInteger(x)?'S'+x:'S'+Math.floor(x)+' T'+Math.round((x%1)*10)};
const COURT={strat:'Stratégie',cont:'Continuité',diff:'Mettre en difficulté',eng:'Engagement',ana:'Analyse',coach:'Coach',arb:'Arbitrage'};
function exInfo(n){for(const t of GA.themes){const e=t.ex.find(x=>x.n===String(n));if(e)return {t,e}}return null}
function critere(n,c){const i=exInfo(n);if(!i)return '';const nv=i.e.nv||[],cols=nv.length===3?[2,3,4]:nv.length===2?[3,4]:[4];if(c===1)return 'pas encore atteint';const k=cols.indexOf(c);return k>=0?nv[k]:''}

/* ---------- Base ---------- */
let DB=charger();
function vide(){return {rec:{},poules:{},alias:{},noms:{},vue:'classes',classe:'',seance:1,eleve:null,journal:[],classesL:{},appel:{},tri:'nom'}}
function charger(){try{const o=JSON.parse(localStorage.getItem(CLEP));if(o&&o.rec)return Object.assign(vide(),o)}catch(e){}return vide()}
function sauver(){try{localStorage.setItem(CLEP,JSON.stringify(DB))}catch(e){alert('Mémoire de l’appareil pleine : exporte une sauvegarde.')}}
// Identité d'un élève : classe + nom normalisé, avec les fusions décidées par le prof.
function cleEleve(classe,nom){let k=norm(classe)+'|'+norm(nom);const seen=new Set();while(DB.alias[k]&&!seen.has(k)){seen.add(k);k=DB.alias[k]}return k}
function nomAffiche(k){return DB.noms[k]||k.split('|')[1]}
function retenirNom(k,nom){if(!DB.noms[k])DB.noms[k]=nom}

/* ---------- Import ---------- */
function ajouterRecord(r){
  const k=cleEleve(r.classe,r.eleve);retenirNom(k,r.eleve);
  const id=k+'|'+r.seance,old=DB.rec[id];
  if(old&&(old.ts||0)>(r.ts||0)&&old.src==='fichier')return 'déjà à jour';
  DB.rec[id]=Object.assign({k},r);SCX={c:r.classe,s:+r.seance};return old?'mis à jour':'nouveau';
}
let SCX=null;   /* classe et séance du dernier QR lu (pour « Encore N élèves à scanner ») */
/* v. « Encore N élèves à scanner » affiché dans le scanner, sous le nom des élèves lus (règle commune des outils prof).
   manque : noms des élèves de la classe sans séance reçue (hors absents notés à l'appel) ; lib : « classe · séance ». */
function resteBloc(manque,total,lib,nAbs){if(!total)return '';const s=manque.length>1?'s':'',ab=nAbs?` · ${nAbs} absent${nAbs>1?'s':''} non compté${nAbs>1?'s':''}`:'';
  return manque.length?`<div class="scan-reste" style="background:#fff7ed;border:2px solid #fb923c;border-radius:12px;padding:8px 10px;color:#14181f;text-align:left"><b style="font-size:20px">Encore ${manque.length} élève${s} à scanner</b> <span style="font-size:14px">· ${esc(lib)}${ab}</span><div style="font-size:15px;margin-top:4px;line-height:1.35">${manque.map(esc).join(', ')}</div></div>`
    :`<div class="scan-reste ok" style="background:#dcfce7;border:2px solid #22c55e;border-radius:12px;padding:8px 10px;color:#14532d;text-align:left"><b style="font-size:20px">✓ Toute la classe est scannée</b> <span style="font-size:14px">· ${esc(lib)}${ab}</span></div>`}
function resteScan(){const x=SCX||{c:DB.classe,s:+DB.seance};if(!x.c||!x.s)return '';
  const c=Object.keys(DB.classesL).find(y=>norm(y)===norm(x.c))||x.c,c0=DB.classe;DB.classe=c;
  try{const K=eleves(),abs=K.filter(k=>apStatut(c,String(x.s),k,null).s==='a'),m=K.filter(k=>!abs.includes(k)&&!DB.rec[k+'|'+x.s]);
    return resteBloc(m.map(nomAffiche),K.length,c+' · séance '+x.s,abs.length)}finally{DB.classe=c0}}
// Deux versions d'une même poule se contredisent si les joueurs diffèrent
// ou si un match terminé dans les deux n'a pas le même score (deux tablettes, deux saisies).
function conflitPoule(x,y){
  if(x.joueurs.map(norm).join('|')!==y.joueurs.map(norm).join('|'))return true;
  return x.matchs.some(m=>{const n=y.matchs.find(q=>q.a===m.a&&q.b===m.b);
    return n&&TTL.etatMatch(m,x.fmt).fini&&TTL.etatMatch(n,y.fmt).fini&&JSON.stringify([m.f||null,m.m])!==JSON.stringify([n.f||null,n.m])});
}
function libelleVersion(x,L){
  if(L.some(y=>y.joueurs.map(norm).join('|')!==x.joueurs.map(norm).join('|')))return x.joueurs.map(esc).join(', ');
  const d=x.matchs.filter(m=>L.some(y=>{const n=y.matchs.find(q=>q.a===m.a&&q.b===m.b);return n&&JSON.stringify([m.f||null,m.m])!==JSON.stringify([n.f||null,n.m])}));
  const h=x.ts?new Date(x.ts*1000).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})+' · ':'';
  return h+d.map(m=>esc(x.joueurs[m.a].split(' ')[0])+'–'+esc(x.joueurs[m.b].split(' ')[0])+' '+(TTL.etatMatch(m,x.fmt).fini?esc(TTL.texteScore(m,x.fmt,'a')):'non joué')).join(' ; ');
}
function ajouterPoule(classe,seance,b,ts){
  if(!b||!b.joueurs||!b.matchs)return;
  const id=norm(classe)+'|'+seance+'|'+b.num,old=DB.poules[id];
  const joues=x=>x.matchs.filter(m=>TTL.etatMatch(m,x.fmt).fini).length;
  const nv={classe,seance:+seance,num:+b.num,fmt:String(b.fmt||'2'),arbDisp:b.arbDisp||'',joueurs:b.joueurs.slice(),matchs:b.matchs.map(m=>({a:m.a,b:m.b,arb:m.arb,f:m.f||null,pj:m.pj||null,pjok:m.pjok||null,co:m.co||null,m:(m.m||[]).map(x=>[+x[0],+x[1]])})),ts:ts||0};
  if(old){
    const sig=x=>x.joueurs.map(norm).join('|')+'#'+JSON.stringify(x.matchs.map(m=>[m.f,m.m]));
    if(conflitPoule(old,nv)){
      DB.poulesAlt=DB.poulesAlt||{};const L=DB.poulesAlt[id]||(DB.poulesAlt[id]=[]);
      if(!L.some(x=>sig(x)===sig(nv)))L.push(nv);if(!L.some(x=>sig(x)===sig(old)))L.push(old);
      if(old.choisi)return; // le prof a déjà tranché
    }
    if(joues(old)>joues(nv)||(joues(old)===joues(nv)&&(old.ts||0)>=(nv.ts||0)))return;
  }
  DB.poules[id]=nv;
  nv.joueurs.forEach(j=>retenirNom(cleEleve(classe,j),j));if(nv.arbDisp)retenirNom(cleEleve(classe,nv.arbDisp),nv.arbDisp);
}
// Fichier JSON de l'appli élève
function importerObjet(o,source){
  if(o&&o.carnetTT)throw new Error('C’est la sauvegarde d’un téléphone, pas un fichier de séance.');
  if(!o||o.app!=='tennis-de-table-eleves')throw new Error('Fichier non reconnu');
  const ts=Date.parse(o.exportedAt)/1000||0;
  if(o.poule&&o.poule.brut)ajouterPoule(o.classe,o.seance,o.poule.brut,ts);
  if(o.arbitrePoule&&o.arbitrePoule.brut)ajouterPoule(o.classe,o.seance,o.arbitrePoule.brut,ts);
  (o.tours||[]).forEach(t=>{if(t&&t.brut)ajouterPoule(o.classe,o.seance+'.'+t.tour,t.brut,ts)});
  if(o.type==='atp'){if(!window.ATPP)throw new Error('Tournoi ATP : module absent');return ATPP.depuisFichier(o)}
  if(o.type==='sce'){if(!window.G6P)throw new Error('Table de SCE : module GAREEPS 2026 absent');return 'SCE '+o.sce+' table '+o.table+' ('+G6P.depuisFichier(o)+')'}
  if(o.type==='poule')return 'poule '+(o.poule?o.poule.numero:'');
  const r={classe:o.classe||'',eleve:o.eleve,seance:+o.seance,date:o.date,ts,src:'fichier',
    axes:(o.axes||[]).map(a=>({k:a.axe,val:!!a.valideAujourdhui})),
    chg:(o.changementsAxe||[]).map(c=>({de:c.de,vers:c.vers,motif:c.motif})),
    ex:(o.exercices||[]).map(e=>({axe:e.axe,n:String(e.exercice),niv:e.niveau||0,rq:e.remarque||'',obs:e.verifiePar||''})),
    bilan:o.bilan||'',disp:!!o.dispense,groupe:o.groupe&&o.groupe.length?o.groupe:null,etoile:o.etoile?o.etoile.map(a=>a.degre||0):null,
    grille:o.grilleCoach||null,g15:o.gestion15||null,
    om:o.observationMatch&&o.observationMatch.synthese?['C','P','S','F','D'].map(k=>o.observationMatch.synthese[k]||0):null,
    pouleResume:o.poule?{num:o.poule.numero,n:o.poule.nbJoueurs,rang:o.poule.rang,pts:o.poule.points,v:o.poule.victoires,d:o.poule.defaites,mv:o.poule.mouvement||''}:null,
    g26:o.g26||null};
  return ajouterRecord(r);
}
// QR code (format compact)
function importerQR(q){
  const ts=q.ts||Date.parse(q.d)/1000||0;
  if(q.t==='Q')throw new Error('C’est un QR de poule (à scanner par la tablette de la table).');
  if(q.t==='C')throw new Error('C’est le QR de démarrage de la classe (pour les tablettes).');
  if(q.t==='T')throw new Error('C’est un QR de changement de groupe (pour un téléphone élève).');
  if(q.t==='P'){const pp=q.p.length>=5?q.p:[q.p[0],q.p[1],q.p[2],'',q.p[3]];const [num,fmt,joueurs,arbDisp,ms]=pp;ajouterPoule(q.c,q.s,{num,fmt,joueurs,arbDisp,matchs:ms.map(([a,b,arb,f,sets,pj,pjok,co])=>({a,b,arb,f:f||null,m:sets,pj:pj||null,pjok:pjok||null,co:co?{a:co[0],b:co[1]}:null}))},ts);return 'Poule '+num+' · séance '+q.s}
  if(q.t==='p')return q.e+' : poule seulement';
  if(q.t==='A'){if(!window.ATPP)throw new Error('QR ATP : module absent');return ATPP.depuisQR(q)}
  if(q.t==='S'){if(!window.G6P)throw new Error('QR de SCE : module GAREEPS 2026 absent');return 'SCE '+q.n+' · table '+q.tb+' ('+G6P.depuisQR(q)+')'}
  const r={classe:q.c||'',eleve:q.e,seance:+q.s,date:q.d,ts,src:'qr',
    axes:(q.x||[]).map(([k,v])=>({k,val:!!v})),
    chg:(q.ch||[]).map(([de,vers,motif])=>({de,vers,motif})),
    ex:(q.ex||[]).map(([a,n,niv,rq,obs])=>({axe:a,n:String(n),niv:niv||0,rq:rq||'',obs:obs||''})),
    bilan:q.b||'',disp:!!q.dp,groupe:q.gr||null,etoile:q.et||null,
    om:q.om||null,
    grille:q.g?{c0:q.g[0],c1:q.g[1],c2:q.g[2],c3:q.g[3],cx:q.g[4],projet:q.pj||'',scoreObserve:q.g[1]+2*q.g[2]+3*q.g[3]}:null,
    g15:q.gq?{duo:q.gq[0]||'',duel:q.gq[1]||''}:null,
    pouleResume:q.p?{num:q.p[0],n:q.p[1],rang:q.p[2],pts:q.p[3],mv:q.p[5]||'',v:(q.p[6]||[]).filter(m=>m[1]===1).length,d:(q.p[6]||[]).filter(m=>m[1]===0).length}:null,
    g26:q.g6&&window.G6P?G6P.g6DepuisQR(q.g6):null};
  const res=ajouterRecord(r);return q.e+' · séance '+q.s+' ('+res+')';
}
async function importerFichiers(files){
  let ok=0,err=[],cy=0;
  async function un(nom,texte){try{const o=JSON.parse(texte);if(o&&o.app==='tt-secours')await importerSecours(o);else if(o&&o.app==='tt-pompidou'&&Array.isArray(o.tournois)){CY_FICHIER=CY_FICHIER.concat(o.tournois);cy+=o.tournois.length;return}else importerObjet(o);ok++}catch(e){err.push(nom+' : '+(e.message||e))}}
  for(const f of files){
    if(/\.zip$/i.test(f.name)){
      try{if(!window.JSZip)await chargerScript('jszip.js');const z=await JSZip.loadAsync(f);const L=Object.values(z.files).filter(x=>!x.dir&&/\.json$/i.test(x.name));for(const x of L)await un(x.name.split('/').pop(),await x.async('string'))}
      catch(e){err.push(f.name+' : zip illisible')}
    }else if(/\.json$/i.test(f.name)||f.type==='application/json')await un(f.name,await f.text());
    else err.push(f.name+' : ni .json ni .zip');
  }
  if(cy)journal(cy+' tournoi'+(cy>1?'s':'')+' du cycle chargé'+(cy>1?'s':'')+' : choisis classe et séance dans « Tournois joués sans tablettes »');
  if(ok||err.length||!cy)journal(ok+' fichier'+(ok>1?'s':'')+' importé'+(ok>1?'s':'')+(err.length?' · '+err.length+' refusé'+(err.length>1?'s':''):''),err);
  choisirClasseParDefaut();sauver();rendre();if(ok)proposerSauvegarde();
}
function journal(t,err){DB.journal.unshift({t,err:err||[],d:new Date().toISOString()});DB.journal=DB.journal.slice(0,20)}
function classes(){const s=new Set(Object.keys(DB.classesL));Object.values(DB.rec).forEach(r=>s.add(r.classe||''));Object.values(DB.poules).forEach(p=>s.add(p.classe||''));return [...s].sort()}
function choisirClasseParDefaut(){const C=classes();if(!C.includes(DB.classe))DB.classe=C[0]||''}

/* ---------- Calculs ---------- */
const recsClasse=()=>Object.values(DB.rec).filter(r=>norm(r.classe)===norm(DB.classe));
const poulesClasse=()=>Object.values(DB.poules).filter(p=>norm(p.classe)===norm(DB.classe));
function seancesClasse(){const s=new Set();recsClasse().forEach(r=>s.add(r.seance));poulesClasse().forEach(p=>s.add(p.seance));return [...s].sort((a,b)=>a-b)}
// Résultat de chaque élève dans chaque poule : ligne de classement + ses matchs
function resultatsPoules(){
  const R={};// k -> seance -> {num,n,rang,pts,v,d,mg,mp,pg,pp,matchs:[]}
  poulesClasse().forEach(P=>{
    const n=P.joueurs.length,C=TTL.classement(n,P.matchs,P.fmt);
    P.joueurs.forEach((j,i)=>{
      const k=cleEleve(P.classe,j),c=C.find(x=>x.i===i);
      const ms=P.matchs.filter(m=>m.a===i||m.b===i).map(m=>{const e=TTL.etatMatch(m,P.fmt),cote=m.a===i?'a':'b';const j=cote==='a'?0:1,pj=m.pj&&m.pj[j]!=null?m.pj[j]:null;return {adv:P.joueurs[m.a===i?m.b:m.a],fini:e.fini,gagne:e.fini?e.w===cote:null,score:e.fini?TTL.texteScore(m,P.fmt,cote):'',pj,pjok:pj==null?null:(m.pjok?m.pjok[j]:null)}});
      let mv='';const tous=P.matchs.every(m=>TTL.etatMatch(m,P.fmt).fini);
      const der=Math.max(...poulesClasse().filter(q=>q.seance===P.seance).map(q=>q.num));
      if(tous&&n>1){mv=c.rang===1&&P.num>1?'monte':c.rang===n&&P.num<der?'descend':'reste'}
      (R[k]=R[k]||{})[P.seance]={num:P.num,n,rang:c.rang,pts:c.pts,v:c.v,d:c.d,mg:c.mg,mp:c.mp,pg:c.pg,pp:c.pp,matchs:ms,mv,complet:tous,arb:P.matchs.filter(m=>m.arb===i).length};
    });
  });
  // résumés seuls (fichiers anciens ou QR élève sans QR de poule)
  recsClasse().forEach(r=>{if(r.pouleResume&&!(R[r.k]&&R[r.k][r.seance])){const p=r.pouleResume;(R[r.k]=R[r.k]||{})[r.seance]={num:p.num,n:p.n,rang:p.rang,pts:p.pts,v:p.v,d:p.d,mg:null,mp:null,pg:null,pp:null,matchs:[],mv:p.mv,resume:true}}});
  return R;
}
// Clé de tri « NOM Prénom » à partir de « Prénom NOM » (comme la liste Pronote)
function cleTri(n){const {nom,pre}=partsNom(n);return nom&&pre?nom+' '+pre:String(n||'')}
const triNom=(a,b)=>cleTri(a).localeCompare(cleTri(b),'fr');
function liste(){const c=Object.keys(DB.classesL).find(x=>norm(x)===norm(DB.classe));return c?DB.classesL[c].eleves:[]}
function eleves(){
  const s=new Set();liste().forEach(n=>{const k=cleEleve(DB.classe,n);retenirNom(k,n);s.add(k)});
  recsClasse().forEach(r=>s.add(r.k));const R=resultatsPoules();Object.keys(R).forEach(k=>s.add(k));
  Object.keys(arbitrages()).forEach(k=>s.add(k));
  return [...s].sort((a,b)=>triNom(nomAffiche(a),nomAffiche(b)));
}
function bilanEleve(k,R){
  const S=Object.entries((R||resultatsPoules())[k]||{}).sort((a,b)=>a[0]-b[0]);
  const t={seances:S.length,matchs:0,v:0,d:0,mg:0,mp:0,pg:0,pp:0,rangs:[],poules:[],complet:true};
  S.forEach(([,x])=>{t.v+=x.v||0;t.d+=x.d||0;t.matchs+=(x.v||0)+(x.d||0);if(x.mg==null)t.complet=false;else{t.mg+=x.mg;t.mp+=x.mp;t.pg+=x.pg;t.pp+=x.pp}t.rangs.push(x.rang);t.poules.push(x.num)});
  const moy=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10:null;
  t.pctV=t.matchs?Math.round(t.v/t.matchs*100):null;t.rangMoy=moy(t.rangs);t.pouleMoy=moy(t.poules);
  t.meilleure=t.poules.length?Math.min(...t.poules):null;t.derniere=t.poules.length?t.poules[t.poules.length-1]:null;
  const recs=recsClasse().filter(r=>r.k===k).sort((a,b)=>a.seance-b.seance);
  t.travail=recs.length;t.exos=recs.reduce((s,r)=>s+r.ex.length,0);t.verts=recs.reduce((s,r)=>s+r.ex.filter(e=>e.niv>=3).length,0);
  t.chg=recs.reduce((s,r)=>s+r.chg.length,0);
  const et=recs.filter(r=>r.etoile&&r.etoile.some(Boolean));t.etDebut=et.length?et[0]:null;t.etFin=et.length>1?et[et.length-1]:null;
  t.mtValides=[...new Set(recs.flatMap(r=>r.axes.filter(a=>a.val).map(a=>a.k)))];
  return t;
}

/* ---------- Protection des données ---------- */
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
const installee=()=>{try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(e){return false}};
function sauvegarder(){DB.saveAt=Date.now();sauver();telecharger('TT_prof_sauvegarde_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(Object.assign({ttProf:1},DB)),'application/json')}
// Après un import : propose une sauvegarde si la dernière date de plus d'un jour.
function proposerSauvegarde(){if(Date.now()-(DB.saveAt||0)>864e5&&confirm('Données importées. Enregistrer une sauvegarde maintenant ? (La dernière date de plus d’un jour.)'))sauvegarder()}
function bandeauSauvegarde(){
  if(!Object.keys(DB.rec).length&&!Object.keys(DB.poules).length)return '';
  const j=DB.saveAt?Math.floor((Date.now()-DB.saveAt)/864e5):null;
  const msg=j==null?'Aucune sauvegarde : si l’iPad efface les données, tout est perdu.':j>=7?`Dernière sauvegarde il y a ${j} jours.`:j>=2?`Dernière sauvegarde il y a ${j} jours.`:'';
  const inst=installee()?'':'<span>Installe l’outil sur l’écran d’accueil (Safari → Partager → « Sur l’écran d’accueil ») : sinon Safari peut effacer ses données après 7 jours sans ouverture.</span>';
  if(!msg&&!inst)return '';
  return `<div class="bandeau${j==null||j>=7?' rouge':''} noprint">${msg?`<span>${msg}</span><button class="bt mini noir" type="button" data-act="sauvegarde">Sauvegarder maintenant</button>`:''}${inst}</div>`;
}

/* ---------- Affichage ---------- */
const DOT=c=>`<i class="dot p${c}" title="${esc(GA.deg[c-1]||'')}"></i>`;
const famCl=k=>{const a=axe(k);return a?{AFL1:'a1',AFL2:'a2',AFL3:'a3'}[a.afl]:''};
function rendre(){
  const C=classes();
  $('#classes').innerHTML=C.length?`<label class="small">Classe <select id="selClasse">${C.map(c=>`<option${c===DB.classe?' selected':''}>${esc(c||'(sans classe)')}</option>`).join('')}</select></label>`:'';
  const g6=!!(window.G6P&&G6P.estG26(Object.keys(DB.classesL).find(x=>norm(x)===norm(DB.classe))));
  const O=[['classes','Classes'],['import','Importer'],['appel','Appel'],['tournoi','Tournoi'],['or','Défis or']].concat(g6?[['g26','GAREEPS'],['atp','ATP']]:[],[['pilotage','Pilotage'],['eleves','Élèves'],['note','Note'],['export','Exporter']]);
  if((DB.vue==='g26'||DB.vue==='atp'||DB.vue==='tables')&&!g6)DB.vue='eleves';
  $('#onglets').innerHTML=O.map(o=>`<button type="button" data-act="vue" data-v="${o[0]}" class="${DB.vue===o[0]||(DB.vue==='tables'&&o[0]==='g26')?'ici':''}">${o[1]}</button>`).join('');
  const V={tables:()=>window.TSCE?TSCE.vue():'',or:()=>window.POP?POP.vue():'',atp:()=>window.ATPP?ATPP.vATP():'',g26:()=>window.G6P?G6P.vG26():'',note:()=>window.vNote?vNote():'',pilotage:()=>window.vPilotage?vPilotage():'',classes:vClasses,appel:vAppel,import:vImport,tournoi:vTournoi,eleves:vEleves,export:vExport,fiche:vFiche};
  $('#main').innerHTML=bandeauSauvegarde()+V[DB.vue]();
}
function vImport(){
  const nR=Object.keys(DB.rec).length,nP=Object.keys(DB.poules).length;
  return `${rappelArchive()}<h2>Récupérer les séances</h2>
  <div class="grille2">
    <section class="carte"><h3>QR codes</h3><p class="small muted">Les élèves montrent leurs QR en fin de séance : scanne-les à la suite, la caméra reste ouverte.</p>
      <button class="bt orange" type="button" data-act="scanner">Scanner les QR codes</button></section>
    <section class="carte"><h3>Fichiers</h3><p class="small muted">Les fichiers .json déposés par les élèves, ou le dossier du Nuage téléchargé en .zip. Sur ordinateur, tu peux aussi les glisser ici.</p>
      <label class="bt noir" for="fic">Choisir des fichiers</label><input id="fic" type="file" multiple accept=".json,.zip,application/json,application/zip" hidden></section>
  </div>
  ${typeof vTournoisCycle==='function'?vTournoisCycle():''}
  <section class="carte"><h3>Dans l’outil</h3><p>${nR} séance${nR>1?'s':''} d’élèves · ${nP} poule${nP>1?'s':''}. Réimporter les mêmes fichiers ne crée pas de doublon.</p>
    ${DB.journal.length?`<ul class="small">${DB.journal.slice(0,6).map(j=>`<li>${new Date(j.d).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})} · ${esc(j.t)}${j.err.length?`<ul>${j.err.slice(0,8).map(e=>`<li class="err">${esc(e)}</li>`).join('')}</ul>`:''}</li>`).join('')}</ul>`:''}</section>
  ${vSecours()}
  <section class="carte"><h3>Passer de l’iPad au PC</h3><p class="small muted">Les données restent sur cet appareil. Exporte une sauvegarde, range-la dans ton espace personnel, puis restaure-la sur l’autre appareil.</p>
    <div class="rangee"><button class="bt mini" type="button" data-act="sauvegarde">Exporter une sauvegarde</button><label class="bt mini" for="resto">Restaurer une sauvegarde</label><input id="resto" type="file" accept=".json" hidden>
    <button class="bt mini danger" type="button" data-act="effacer">Tout effacer</button></div></section>`;
}
function vTournoi(){
  const S=seancesClasse();if(!S.length)return `<h2>Tournoi</h2><p class="muted">Aucune donnée pour cette classe : importe d’abord des séances.</p>`;
  if(!S.includes(DB.seance))DB.seance=S[S.length-1];
  const P=poulesClasse().filter(p=>p.seance===DB.seance).sort((a,b)=>a.num-b.num);
  const R=resultatsPoules();
  const AR=arbitrages();
  const sansPoule=eleves().filter(k=>!(R[k]&&R[k][DB.seance])&&!(AR[k]&&AR[k][DB.seance])&&recsClasse().some(r=>r.k===k&&r.seance===DB.seance&&!r.disp));
  return `<h2>Tournoi · séance ${labS(DB.seance)}</h2>
  <div class="strip">${S.map(s=>`<button type="button" data-act="seance" data-v="${s}" class="${s===DB.seance?'ici':''}">${labS(s)}</button>`).join('')}</div>
  ${P.length?'':'<p class="muted">Aucune poule complète reçue pour cette séance.</p>'}
  <div class="poules">${P.map(p=>{const n=p.joueurs.length,C=TTL.classement(n,p.matchs,p.fmt),tous=p.matchs.every(m=>TTL.etatMatch(m,p.fmt).fini);
    return `<section class="carte"><h3>Poule ${p.num} <span class="small muted">· ${n} joueurs · ${p.fmt==='1'?'1 manche':p.fmt+' manches gagnantes'}</span></h3>
      ${p.arbDisp?`<p class="small">Arbitre : <b>${esc(p.arbDisp)}</b> (dispensé)</p>`:''}
      ${(()=>{const id=norm(p.classe)+'|'+p.seance+'|'+p.num,L=(DB.poulesAlt||{})[id];if(!L||L.length<2)return '';
        return `<div class="avert small"><b>Saisies différentes reçues pour cette poule</b>${p.choisi?' (choix fait)':' : touche la bonne version'} :<br>${L.map((x,i)=>`<button class="bt mini" type="button" data-act="version" data-id="${esc(id)}" data-v="${i}">${libelleVersion(x,L)}</button>`).join(' ')}</div>`})()}
      <table class="cl"><thead><tr><th>Rang</th><th>Joueur</th><th>Pts</th><th>V</th><th>D</th><th>Manches</th><th>Points</th><th></th></tr></thead><tbody>
      ${C.map(c=>{const k=cleEleve(p.classe,p.joueurs[c.i]);const der=Math.max(...P.map(q=>q.num));const mv=tous&&n>1?(c.rang===1&&p.num>1?'↑':c.rang===n&&p.num<der?'↓':''):'';
        return `<tr><td>${c.rang}</td><td><button class="lien" type="button" data-act="fiche" data-k="${esc(k)}">${esc(p.joueurs[c.i])}</button></td><td><b>${c.pts}</b></td><td>${c.v}</td><td>${c.d}</td><td>${c.mg}-${c.mp}</td><td>${c.pg}-${c.pp}</td><td class="mv">${mv}</td></tr>`}).join('')}</tbody></table>
      <details><summary class="small">Les ${p.matchs.length} matchs</summary><ul class="matchs">${p.matchs.map(m=>{const e=TTL.etatMatch(m,p.fmt);
        return `<li>${esc(p.joueurs[m.a])} – ${esc(p.joueurs[m.b])} : ${e.fini?`<b>${esc(TTL.texteScore(m,p.fmt,'a'))}</b>`:'<span class="muted">non joué</span>'}${m.arb!=null?` <span class="muted">· arb. ${esc(p.joueurs[m.arb])}</span>`:''}</li>`}).join('')}</ul></details></section>`}).join('')}</div>
  ${(()=>{const {rangs,nb}=rangsClasse(R);const L=Object.keys(rangs).filter(k=>rangs[k][DB.seance]).sort((a,b)=>rangs[a][DB.seance]-rangs[b][DB.seance]);
    return L.length?`<section class="carte"><h3>Classement de la classe · séance ${labS(DB.seance)}</h3><p class="small muted">Poule 1 d’abord, puis le rang dans la poule.</p><div class="tablewrap"><table class="cl"><thead><tr><th>Classe</th><th>Élève</th><th>Poule</th><th>Rang poule</th><th>Pts</th><th>V-D</th></tr></thead><tbody>
      ${L.map(k=>{const c=R[k][DB.seance];return `<tr><td><b>${rangs[k][DB.seance]}</b>/${nb[DB.seance]}</td><td>${esc(nomAffiche(k))}</td><td>${c.num}</td><td>${c.rang}/${c.n}</td><td>${c.pts}</td><td>${c.v}-${c.d}</td></tr>`}).join('')}</tbody></table></div></section>`:''})()}
  ${sansPoule.length?`<section class="carte"><h3>Sans poule reçue</h3><p class="small">${sansPoule.map(k=>esc(nomAffiche(k))).join(', ')}</p><p class="small muted">Leur poule n’a pas été envoyée (QR « Poule » ou fichier du téléphone qui a saisi les scores).</p></section>`:''}`;
}
function vEleves(){
  const L=eleves();if(!L.length)return `<h2>Élèves</h2><p class="muted">Aucune donnée pour cette classe.</p>`;
  const S=seancesClasse(),R=resultatsPoules(),A=arbitrages(),CC=classementCycle(R),RC=rangsClasse(R).rangs;
  if(DB.tri==='classement')L.sort((a,b)=>((CC[a]||{}).place||999)-((CC[b]||{}).place||999));
  return `<h2>Élèves · ${esc(DB.classe||'')}</h2><p class="small muted">Pour chaque séance : n° de poule, rang dans la poule et (rang dans la classe). Touche un nom pour voir sa fiche.</p>
  <div class="rangee" style="margin-bottom:8px"><span class="small">Trier par :</span><button class="bt mini${DB.tri!=='classement'?' noir':''}" type="button" data-act="tri" data-v="nom">Nom</button><button class="bt mini${DB.tri==='classement'?' noir':''}" type="button" data-act="tri" data-v="classement">Classement du cycle</button></div>
  <div class="tablewrap"><table class="cl bil"><thead><tr><th>Élève</th><th>Classement</th><th>Rang classe moy.</th>${S.map(s=>`<th>${labC(s)}</th>`).join('')}<th>Abs.</th><th>Disp.</th><th>Ret.</th><th>Tenue</th><th>Matchs</th><th>V</th><th>D</th><th>% V</th><th>Manches G-P</th><th>Points G-P</th><th>Poule moy.</th><th>Exos</th><th>Chgt axe</th></tr></thead><tbody>
  ${L.map(k=>{const t=bilanEleve(k,R),x=R[k]||{};const recs=new Set(recsClasse().filter(r=>r.k===k).map(r=>r.seance));
    const st=S.map(s=>statut(k,s,R,A).c),cc=CC[k];
    return `<tr><td><button class="lien" type="button" data-act="fiche" data-k="${esc(k)}">${esc(nomAffiche(k))}</button></td><td><b>${cc?cc.place:'–'}</b></td><td>${cc?String(cc.moy).replace('.',','):'–'}</td>${S.map((s,j)=>{const c=x[s];if(c)return `<td class="rg r${Math.min(c.rang,4)}">P${c.num}·${c.rang}/${c.n} <small>(${(RC[k]||{})[s]})</small></td>`;const v=st[j];return `<td class="${v==='rien'?'vide':''}">${v==='disp'?'Disp.':v==='absent'||v==='abj'?'Abs.':recs.has(s)?'✓':'–'}</td>`}).join('')}
    <td>${st.filter(v=>v==='absent'||v==='abj').length||''}</td><td>${st.filter(v=>v==='disp').length||''}</td><td>${st.filter(v=>v==='retard').length||''}</td><td>${st.filter(v=>v==='tenue').length||''}</td>
    <td>${t.matchs}</td><td>${t.v}</td><td>${t.d}</td><td>${t.pctV==null?'–':t.pctV+' %'}</td><td>${t.complet?t.mg+'-'+t.mp:'–'}</td><td>${t.complet?t.pg+'-'+t.pp:'–'}</td><td>${t.pouleMoy==null?'–':String(t.pouleMoy).replace('.',',')}</td><td>${t.exos}${t.verts?` <span class="small muted">(${t.verts} vert)</span>`:''}</td><td>${t.chg||''}</td></tr>`}).join('')}
  </tbody></table></div>
  <p class="small muted">Classement du cycle : moyenne des rangs dans la classe sur les séances jouées. « ✓ » : séance reçue sans poule. « – » : rien reçu (voir l’onglet Appel). Couleur : rang dans la poule.</p>`;
}
function vFiche(){
  const k=DB.eleve;if(!k)return vEleves();
  const R=resultatsPoules(),t=bilanEleve(k,R),x=R[k]||{},A=arbitrages(),RC=rangsClasse(R),CC=classementCycle(R)[k];
  const recs=recsClasse().filter(r=>r.k===k).sort((a,b)=>a.seance-b.seance);
  const S=[...new Set(Object.keys(x).map(Number).concat(recs.map(r=>r.seance)).concat(Object.keys(A[k]||{}).map(Number)))].sort((a,b)=>a-b);
  const autres=eleves().filter(e=>e!==k);
  const etoile=(r,lab)=>r?`<div><b>${lab} (séance ${r.seance})</b><div class="et">${GA.axes.map((a,i)=>`<span>${DOT(r.etoile[i]||0)} ${COURT[a.k]}</span>`).join('')}</div></div>`:'';
  return `<div class="rangee noprint"><button class="bt mini" type="button" data-act="vue" data-v="eleves">← Élèves</button><button class="bt mini" type="button" data-act="imprimer">Imprimer la fiche</button></div>
  <h2>${esc(nomAffiche(k))}</h2>
  <div class="chiffres"><div><b>${t.matchs}</b>matchs</div><div><b>${t.v}-${t.d}</b>V-D</div><div><b>${t.pctV==null?'–':t.pctV+'%'}</b>victoires</div><div><b>${t.complet?t.mg+'-'+t.mp:'–'}</b>manches</div><div><b>${t.complet?t.pg+'-'+t.pp:'–'}</b>points</div><div><b>${t.pouleMoy==null?'–':String(t.pouleMoy).replace('.',',')}</b>poule moy.</div><div><b>${CC?CC.place:'–'}</b>classement${CC?` (moy. ${String(CC.moy).replace('.',',')})`:''}</div></div>
  ${window.PLUS&&PLUS.fiche?PLUS.fiche(k,R):''}
  ${window.G6P?G6P.ficheG26(k):''}
  ${t.etDebut?`<section class="carte"><h3>Étoile</h3>${etoile(t.etDebut,'Début')}${etoile(t.etFin,'Fin')}</section>`:''}
  ${t.mtValides.length?`<p><b>Matchs à thème validés :</b> ${t.mtValides.map(a=>`<span class="fam ${famCl(a)}">${esc(COURT[a]||a)}</span>`).join(' ')}</p>`:''}
  ${S.map(s=>{const p=x[s],r=recs.find(y=>y.seance===s);
    const st=statut(k,Math.floor(s),R,A),ar=(A[k]||{})[s],rc=(RC.rangs[k]||{})[s];
    return `<section class="carte"><h3>Séance ${labS(s)}${r&&r.date?` <span class="small muted">· ${new Date(r.date).toLocaleDateString('fr-FR')}</span>`:''} <span class="badge st-${st.c}">${STATUTS[st.c]}</span>${rc?` <span class="badge">${rc}e de la classe</span>`:''}</h3>
    ${ar?`<p>Arbitre (dispensé) de la poule ${ar.num} : ${ar.matchs} match${ar.matchs>1?'s':''} arbitré${ar.matchs>1?'s':''}.</p>`:''}
    ${p?`<p><b>Poule ${p.num}</b> · rang ${p.rang}/${p.n} · ${p.pts} pts · ${p.v} V, ${p.d} D${p.mg!=null?` · manches ${p.mg}-${p.mp} · points ${p.pg}-${p.pp}`:''}${p.mv?` · <b>${p.mv}</b>`:''}${p.arb?` · ${p.arb} arbitrage${p.arb>1?'s':''}`:''}</p>
      ${p.matchs.length?`<ul class="matchs">${p.matchs.map(m=>`<li class="${m.gagne?'g':m.gagne===false?'p':''}">${m.gagne?'Gagné':m.gagne===false?'Perdu':'Non joué'} contre ${esc(m.adv)} ${m.score?`: ${esc(m.score)}`:''}${m.pj!=null?` <span class="small">· projet « ${esc(TTL.PROJETS[m.pj])} »${m.pjok===true?' ✓ réalisé':m.pjok===false?' ✗ non réalisé':''}</span>`:''}</li>`).join('')}</ul>`:p.resume?'<p class="small muted">Résumé seulement (détail des matchs non reçu).</p>':''}`:''}
    ${r?`<div class="travail">${r.axes.map(a=>`<span class="fam ${famCl(a.k)}">${esc(COURT[a.k]||a.k)}${a.val?' ✓ validé':''}</span>`).join(' ')}
      ${r.ex.length?`<ul>${r.ex.map(e=>{const i=exInfo(e.n);return `<li>${e.niv?DOT(e.niv):'<i class="dot"></i>'} Ex. ${esc(e.n)}${i?' · '+esc(i.e.t):''}${e.niv?` <span class="small muted">— ${esc(critere(e.n,e.niv))}</span>${e.obs?` <span class="badge st-present">vérifié par ${esc(e.obs)}</span>`:' <span class="badge">non vérifié</span>'}`:''}${e.rq?` <i>« ${esc(e.rq)} »</i>`:''}</li>`}).join('')}</ul>`:''}
      ${r.chg.map(c=>`<p class="avert small">Changement d’axe non validé : ${esc(COURT[c.de]||c.de)} → ${esc(COURT[c.vers]||c.vers||'aucun')} · « ${esc(c.motif)} »</p>`).join('')}
      ${r.om?(()=>{const [C,P,S,F,D]=r.om,g=C+P+S,n=g+F+D;return n?`<p class="small">Observation de match : ${n} échanges · fautes directes ${Math.round(100*F/n)} % · gagnés en plaçant ou smashant ${g?Math.round(100*(P+S)/g):0} % · ${S} smash${S>1?'s':''} · débordé ${D}</p>`:''})():''}
      ${r.grille?`<p class="small">Grille du coach : score observé ${r.grille.scoreObserve}${r.grille.projet?` · projet : « ${esc(r.grille.projet)} »`:''}</p>`:''}
      ${r.g15?`<p class="small"><b>Gestion des 15 min</b> · duo : ${esc(r.g15.duo||'—')} · duel : ${esc(r.g15.duel||'—')}</p>`:''}
      ${r.bilan?`<p class="small"><b>Bilan :</b> ${esc(r.bilan)}</p>`:''}</div>`:''}</section>`}).join('')}
  <section class="carte"><h3>QR de reprise</h3><p class="small muted">Si l’élève change de tablette ou si son groupe a oublié son code : ce QR lui rend son étoile, ses axes, ses matchs à thème validés et ses poules (d’après ce qu’il t’a envoyé). Dans son groupe : Mon groupe → « Scanner le QR de l’élève qui arrive ».</p>
    <button class="bt noir" type="button" data-act="reprise" data-k="${esc(k)}">Afficher le QR de reprise</button></section>
  ${autres.length?`<section class="carte"><h3>Même élève sous un autre nom ?</h3><p class="small muted">Si ${esc(nomAffiche(k))} apparaît aussi avec une faute de frappe, fusionne les deux.</p>
    <div class="rangee"><select id="fusion"><option value="">— Choisir —</option>${autres.map(a=>`<option value="${esc(a)}">${esc(nomAffiche(a))}</option>`).join('')}</select><button class="bt mini" type="button" data-act="fusionner">Fusionner dans ${esc(nomAffiche(k))}</button></div></section>`:''}`;
}
function vExport(){
  return `<h2>Exporter pour la note</h2>${cahierLien()}${AVT('tableau','Vérifie les notes avant de les reporter dans Pronote.')}<p class="muted small">Fichiers .csv à ouvrir dans Excel ou LibreOffice (séparateur point-virgule). Classe : ${esc(DB.classe||'—')}.</p>
  <div class="grille2">
    <section class="carte"><h3>Bilan par élève</h3><p class="small muted">Une ligne par élève : classement du cycle, absences, dispenses, matchs, V, D, % de victoires, manches et points gagnés-perdus, poule moyenne, meilleure et dernière poule, rang moyen, exercices, changements d’axe.</p><button class="bt orange" type="button" data-act="csv" data-v="bilan">Télécharger</button></section>
    <section class="carte"><h3>Tournoi séance par séance</h3><p class="small muted">Une ligne par élève et par séance : poule, rang, points, V, D, manches, points.</p><button class="bt noir" type="button" data-act="csv" data-v="tournoi">Télécharger</button></section>
    <section class="carte"><h3>Séances de travail</h3><p class="small muted">Une ligne par exercice : axes, exercice, niveau atteint, critère, matchs à thème validés, changements d’axe, bilan.</p><button class="bt noir" type="button" data-act="csv" data-v="seances">Télécharger</button></section>
  </div>`;
}

/* ---------- Arbitres dispensés, appel, classements de classe ---------- */
function arbitrages(){const A={};poulesClasse().forEach(P=>{if(!P.arbDisp)return;const k=cleEleve(P.classe,P.arbDisp);(A[k]=A[k]||{})[P.seance]={num:P.num,matchs:P.matchs.filter(m=>TTL.etatMatch(m,P.fmt).fini).length}});return A}
const STATUTS={present:'Présent',disp:'Inapte',ip:'Inapte partiel',absent:'Absent',abj:'Absent justifié',oubli:'Oubli d’envoi',rien:'Rien reçu',retard:'En retard',tenue:'Oubli de tenue'};
/* chantier 10 (comme Demi-fond prof) : statut = module Appel (4 statuts + précisions), sinon ancien appel, sinon automatique.
   Codes rendus au reste de l'outil (ATP, export, points d'attention) : present, retard, tenue, oubli, absent, abj, disp (= inapte), ip, rien. */
function autoAp(k,s,R,A){const r=DB.rec[k+'|'+s];
  if(r&&r.disp)return {s:'i',info:'dispensé selon sa séance'};if(A&&A[k]&&A[k][s])return {s:'i',info:'arbitre dispensé de poule'};
  if(r||(R&&R[k]&&Object.keys(R[k]).some(x=>Math.floor(+x)===+s)))return {s:'p',info:'séance ou poule reçue'};return {nonRecu:true}}
function statut(k,s,R,A,c){c=c||DB.classe;const st=apStatut(c,String(+s),k,autoAp(k,+s,R,A)),m=st.m||[];let x;
  if(!st.s)x='rien';else if(st.s==='a')x=m.includes('just')?'abj':'absent';else if(st.s==='i')x='disp';else if(st.s==='ip')x='ip';
  else x=m.includes('oubli')?'oubli':m.includes('retard')?'retard':m.includes('tenue')?'tenue':'present';
  return {c:x,m,s4:st.s,manuel:st.src==='appel'||st.src==='ancien'}}
// Rang dans la classe à une séance : poule 1 d'abord, puis rang dans la poule (montante-descendante).
function rangsClasse(R){
  const parS={};
  Object.entries(R).forEach(([k,x])=>Object.entries(x).forEach(([s,c])=>(parS[s]=parS[s]||[]).push({k,num:c.num,rang:c.rang})));
  const out={},nb={};
  Object.entries(parS).forEach(([s,L])=>{L.sort((a,b)=>a.num-b.num||a.rang-b.rang);nb[s]=L.length;L.forEach((e,i)=>{(out[e.k]=out[e.k]||{})[s]=i+1})});
  return {rangs:out,nb};
}
// Classement du cycle : moyenne des rangs dans la classe (puis plus de séances jouées, puis % de victoires).
function classementCycle(R){
  const {rangs}=rangsClasse(R);
  const L=Object.entries(rangs).map(([k,x])=>{const v=Object.values(x);const t=bilanEleve(k,R);return {k,moy:v.reduce((a,b)=>a+b,0)/v.length,n:v.length,pct:t.pctV||0}});
  L.sort((a,b)=>a.moy-b.moy||b.n-a.n||b.pct-a.pct);
  const pos={};L.forEach((e,i)=>{pos[e.k]={place:i+1,moy:Math.round(e.moy*10)/10,n:e.n}});
  return pos;
}

async function qrReprise(k){
  const R=resultatsPoules(),recs=recsClasse().filter(r=>r.k===k).sort((a,b)=>a.seance-b.seance);
  const h={s:recs.filter(r=>r.axes.length||(r.etoile&&r.etoile.some(Boolean))).map(r=>[r.seance,[(r.axes[0]||{}).k||'',(r.axes[1]||{}).k||''],r.axes.filter(a=>a.val).map(a=>a.k),r.etoile&&r.etoile.some(Boolean)?r.etoile:0]),
    p:Object.entries(R[k]||{}).map(([s,x])=>[+s,x.num,x.rang,x.n,x.v,x.d,x.mv==='monte'?'monte en poule '+(x.num-1):x.mv==='descend'?'descend en poule '+(x.num+1):x.mv==='reste'?'reste en poule '+x.num:''])};
  const txt=await TTQR.encoder({a:'TTE',v:1,t:'T',c:DB.classe,e:nomAffiche(k),h});
  let svg;try{svg=TTQR.svgQR(txt)}catch(e){svg='<p class="avert">Historique trop long pour un QR.</p>'}
  const d=document.createElement('div');d.className='qr-plein';
  d.innerHTML=`<div><h2>${esc(nomAffiche(k))} · reprise</h2><p>Mon groupe → « Scanner le QR de l’élève qui arrive »</p><div class="qrbox">${svg}</div><button class="bt noir" type="button">Fermer</button></div>`;
  d.querySelector('button').onclick=()=>d.remove();document.body.appendChild(d);
}

/* ---------- Classes : import des listes Pronote ---------- */
// Sépare « NOM Prénom » / « Prénom NOM » : les mots en majuscules + les particules
// en minuscules qui les précèdent (« de VILLIERS », « van der BERG ») forment le nom.
function partsNom(t){
  const w=String(t||'').replace(/\s+/g,' ').trim().split(' ').filter(Boolean);
  const maj=x=>x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x),part=x=>/^(de|du|des|d'|d’|le|la|van|von|der|den|di|da|del|dos)$/.test(x);
  const dans=w.map(maj);
  for(let i=w.length-2;i>=0;i--)if(!dans[i]&&part(w[i])&&dans[i+1])dans[i]=true;
  return {nom:w.filter((x,i)=>dans[i]).join(' '),pre:w.filter((x,i)=>!dans[i]).join(' ')};
}
function decouperNom(t){
  t=String(t||'').replace(/\s+/g,' ').trim();if(!t)return null;
  const {nom,pre}=partsNom(t);
  if(nom&&pre)return pre+' '+nom;
  return t; // déjà « Prénom Nom » ou tout en majuscules
}
function lireLignes(rows,classeDefaut){
  rows=rows.map(r=>(r||[]).map(c=>c==null?'':String(c).trim()));
  const hi=rows.findIndex(r=>r.some(c=>/^(é|e)l(è|e)ve|^nom\b|^nom$|pr(é|e)nom/i.test(c)));
  const H=hi>=0?rows[hi].map(c=>norm(c)):[];
  const col=re=>H.findIndex(h=>re.test(h));
  const iNom=col(/^nom( de famille)?$/),iPre=col(/^prenom/),iEl=col(/^eleve|^nom prenom|^nom et prenom|^identite/),iCl=col(/^classe/);
  const out={};
  rows.slice(hi+1).forEach(r=>{
    let n='';
    if(iNom>=0&&iPre>=0&&r[iNom])n=r[iPre]+' '+r[iNom].toUpperCase();
    else if(iEl>=0)n=decouperNom(r[iEl]);
    else if(hi<0)n=decouperNom(r[0]);
    if(!n||/^(total|effectif)/i.test(n))return;
    const c=classeDefaut||(iCl>=0&&r[iCl]);if(!c)return;if(classeDefaut&&iCl>=0&&r[iCl]&&window.EPSCours&&EPSCours.pronoteNote)EPSCours.pronoteNote(classeDefaut,n.trim(),r[iCl]); /* nom écrit = groupe : remplace la classe Pronote (groupes de Terminale) */
    (out[c]=out[c]||new Set()).add(n.trim());
  });
  return out;
}
// Bibliothèques lourdes chargées seulement quand on en a besoin (xlsx : 880 Ko). Elles restent en cache pour le hors ligne.
function chargerScript(src){return new Promise((ok,ko)=>{if(document.querySelector('script[data-lib="'+src+'"]')){const t=setInterval(()=>{if(src==='xlsx.js'?window.XLSX:window.JSZip){clearInterval(t);ok()}},50);return}
  const e=document.createElement('script');e.src=src;e.dataset.lib=src;e.onload=()=>ok();e.onerror=()=>ko(new Error('Impossible de charger '+src));document.head.appendChild(e)})}
/* Classe déjà présente : ajouter les élèves du fichier à la liste actuelle, ou remplacer la liste */
const cleNomL=n=>String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().split(/[\s'’-]+/).filter(Boolean).sort().join(' ');
function modeListe(C,actuelle,tout){
  const ex=C.filter(c=>(actuelle(c)||[]).length);if(!ex.length)return Promise.resolve('remplacer');
  const e=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let petit=false;
  const lignes=ex.map(c=>{const a=actuelle(c),ka=new Set(a.map(cleNomL)),f=[...tout[c].keys()],kf=new Set(f.map(cleNomL));
    const nv=f.filter(n=>!ka.has(cleNomL(n))).length,abs=a.filter(n=>!kf.has(cleNomL(n))).length;if(f.length<a.length/2)petit=true;
    return `<li><b>${e(c)}</b> : ${a.length} élève${a.length>1?'s':''} dans l’appli, ${f.length} dans le fichier — ${nv} nouveau${nv>1?'x':''}${abs?`, ${abs} absent${abs>1?'s':''} du fichier`:''}</li>`}).join('');
  return new Promise(ok=>{const d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(15,20,30,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    const bt=(v,t,s,pri)=>`<button type="button" data-v="${v}" style="display:block;width:100%;text-align:left;min-height:52px;margin:8px 0 0;padding:10px 14px;border-radius:12px;border:0;font:inherit;cursor:pointer;background:${pri?'#1c2128':'#e5e9f0'};color:${pri?'#fff':'#14181f'}"><b>${t}</b><br><span style="font-size:14px;opacity:.85">${s}</span></button>`;
    d.innerHTML=`<div role="dialog" aria-modal="true" style="background:#fff;color:#14181f;border-radius:16px;max-width:500px;width:100%;max-height:90vh;overflow:auto;padding:18px;font-size:17px;line-height:1.4;box-shadow:0 12px 40px rgba(0,0,0,.3)">
      <h3 style="margin:0 0 6px;font-size:21px">Cette classe existe déjà</h3><ul style="margin:6px 0;padding-left:20px;font-size:15px">${lignes}</ul>
      ${bt('ajout','Ajouter ces élèves','Garde la liste actuelle et ajoute seulement les noms nouveaux. Pour un élève arrivé en cours d’année.',petit)}
      ${bt('remplacer','Remplacer la liste','La liste devient celle du fichier. Un élève absent du fichier garde ses résultats, mais passe « Hors liste ».',!petit)}
      ${bt('','Annuler','Ne rien changer.',false)}</div>`;
    d.addEventListener('click',ev=>{const b=ev.target.closest('button[data-v]');if(!b)return;d.remove();ok(b.dataset.v||null)});
    document.body.appendChild(d)})}
function fusionListe(t,anciens){const vus=new Set([...t.keys()].map(cleNomL));(anciens||[]).forEach(n=>{if(!vus.has(cleNomL(n))){t instanceof Map?t.set(n,''):t.add(n)}})}
const RESCAN=L=>'\n\nAu prochain cours ('+L.join(', ')+'), fais scanner une fois le « QR d’inscription » à tous les groupes : bouton « 📋 Nouveau téléphone ? » sous le QR du jour. Le QR du jour seul n’apporte pas la nouvelle liste.';
async function importerListe(files,texte,classeDefaut){
  let lots=[];
  if(files&&files.length&&!window.XLSX)await chargerScript('xlsx.js');
  for(const f of files||[]){
    const buf=await f.arrayBuffer();let wb;
    if(/\.(csv|txt)$/i.test(f.name)||/text|csv/.test(f.type)){
      // CSV : UTF-8 (LibreOffice, Google Sheets, Mac) sinon Windows-1252 (Excel Windows)
      let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){t=new TextDecoder('windows-1252').decode(buf)}
      t=t.replace(/^\uFEFF/,'');const sep=['\t',';',','].map(c=>[c,t.split(/\r?\n/)[0].split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
      wb=XLSX.read(t,{type:'string',FS:sep});
    }else wb=XLSX.read(buf,{type:'array'});
    const avant=lots.length;
    wb.SheetNames.forEach(sn=>lots.push(XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:false,defval:''})));
    lots.slice(avant).forEach(r=>r.fichier=f.name);
  }
  if(texte&&texte.trim())lots.push(texte.trim().split(/\r?\n/).map(l=>l.split(/\t|;/)));
  const tout={},vides=new Set(),pleins=new Set();lots.forEach(rows=>{const L=lireLignes(rows,classeDefaut),n=Object.keys(L).length;if(rows.fichier)(n?pleins:vides).add(rows.fichier);Object.entries(L).forEach(([c,set])=>{(tout[c]=tout[c]||new Set());set.forEach(n=>tout[c].add(n))})});
  const rates=[...vides].filter(f=>!pleins.has(f));
  const C=Object.keys(tout);
  if(!C.length){alert(classeDefaut?'Aucun nom trouvé dans ce fichier.':'Aucun élève trouvé. Il faut une colonne « Classe », ou bien écrire le nom de la classe avant d’importer.');return}
  if(rates.length)alert('Aucun élève lu dans : '+rates.join(', ')+'.\nLes autres fichiers sont importés. Vérifie la colonne « Classe » ou importe ce fichier seul en écrivant le nom de la classe.');
  const avant={};C.forEach(c=>avant[c]=((DB.classesL[c]||{}).eleves||[]).slice());
  const mode=await modeListe(C,c=>avant[c],tout);if(!mode)return;
  if(mode==='ajout')C.forEach(c=>fusionListe(tout[c],avant[c]));
  C.forEach(c=>{const old=DB.classesL[c]||{};DB.classesL[c]=Object.assign({},old,{eleves:[...tout[c]].sort(triNom),lien:old.lien||''})});   /* 25/12/2026 : le parcours, les paliers et la clé de la classe restent */
  const refaire=C.filter(c=>avant[c].length&&avant[c].join('|')!==DB.classesL[c].eleves.join('|'));
  journal('Listes importées : '+C.map(c=>c+' ('+tout[c].size+')').join(', '));if(mode==='ajout'){const r=C.map(c=>{const ka=new Set(avant[c].map(cleNomL)),nv=[...tout[c].keys()].filter(n=>!ka.has(cleNomL(n)));return c+' : '+(nv.length?'+'+nv.length+' ('+nv.join(', ')+')':'aucun nouveau nom')+' → '+tout[c].size+' élèves'});setTimeout(()=>alert('Élèves ajoutés\n'+r.join('\n')+(refaire.length?RESCAN(refaire):'')),50)}
  else if(refaire.length)setTimeout(()=>alert('Liste remplacée.'+RESCAN(refaire)),50);
  DB.classe=C[0];sauver();rendre();
}
/* 24/11/2026 : choisir la séance que le QR de la classe ouvre aujourd'hui (mémoire commune eps-code.js) */
const SQR={
  lire(app,c,L){return EPSCode.seanceDuJour(app,c,(L||[]).map(y=>String(y.v)))},   /* v2 (chantier 9) : toujours une séance proposée */
  ecrire(app,c,s){EPSCode.choisirSeance(app,c,s)},
  html(app,c,L){const s=SQR.lire(app,c,L),x=L.find(y=>String(y.v)===s),on=y=>String(y.v)===s;
    return `<div class="sqr" style="margin:8px 0"><p style="margin:0 0 6px">${x?'Ce QR ouvre la <b>'+esc(x.n)+'</b> aujourd’hui (pendant 2 h après le scan). Autre séance :':'<b>Choisissez la séance</b> que ce QR ouvre aujourd’hui :'}</p><div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center">${L.map(y=>`<button type="button" data-sqr="${esc(c)}|${esc(String(y.v))}" aria-pressed="${on(y)}" style="min-width:52px;min-height:48px;border-radius:12px;font-weight:800;font-size:17px;cursor:pointer;border:2px solid ${on(y)?'#15803d':'#cbd5e1'};background:${on(y)?'#15803d':'#fff'};color:${on(y)?'#fff':'#111'}">${esc(y.c)}</button>`).join('')}</div><p style="margin:10px 0 0;text-align:center"><button type="button" data-sqrprep="${esc(c)}" style="min-height:46px;padding:0 16px;border-radius:12px;font-weight:700;font-size:16px;cursor:pointer;border:2px solid #cbd5e1;background:#fff;color:#111">▦ QR du jour en grand · 🖨 imprimer</button></p></div>`},
  brancher(app,rouvrir,prep){document.addEventListener('click',e=>{const p=e.target.closest&&e.target.closest('[data-sqrprep]');if(p){e.preventDefault();e.stopPropagation();if(prep)prep(p.dataset.sqrprep);return}
    const b=e.target.closest&&e.target.closest('[data-sqr]');if(!b)return;e.preventDefault();e.stopPropagation();
    const v=b.dataset.sqr,i=v.lastIndexOf('|'),c=v.slice(0,i);SQR.ecrire(app,c,v.slice(i+1));document.querySelectorAll('.qr-plein,.voile').forEach(x=>{if(x.contains(b))x.remove()});rouvrir(c)},true)}
};
SQR.brancher('ttp',c=>qrDemarrage(c),c=>{const L=DB.classesL[c];if(!L)return;if(!L.cc){L.cc=EPSCode.nouvelleCle();sauver()}EPSCode.preparer({app:'ttp',classe:c,cle:L.cc,titre:'Tennis de table',seances:Array.from({length:9},(_,i)=>({v:String(i+1),n:'Séance '+(i+1),c:'S'+(i+1)})).map(x=>({v:x.v,n:x.n})),qr:cj=>qrDemarrage(c,cj,true)})});
/* 11/12/2026 : QR du cours léger par défaut (sans liste : bien plus facile à lire) ; QR d'inscription complet au choix */
/* 25/12/2026 : points ATP, absents, polygones et priorités partent par numéro d'élève (G26.versQR), pour la séance que ce QR ouvre */
async function qrDemarrage(c,cjForce,svgSeul,complet){
  const L=DB.classesL[c],k=await clePublique();if(!L.cc){L.cc=EPSCode.nouvelleCle();sauver()}const q={a:'TTE',v:1,t:'C',c,l:L.eleves,u:L.lien||'',k,cc:L.cc,cj:cjForce||await EPSCode.cjDuJour('ttp',c,L.cc,undefined,Array.from({length:9},(_,i)=>String(i+1)))};
  if(window.G6P&&G6P.estG26(c)){const h=G6P.histoire(c),AT=window.ATPP,main=cjForce==='0000';   // parcours GAREEPS 2026
    const s=(q.cj&&+q.cj.s)||(main&&+(document.getElementById('main-s')||{}).value)||DB.seance||1,at=AT?AT.pourQR(c,s):null;
    q.pa='g26';q.pal=G6P.palAncien(c);q.pp=G6P.palDe(c);if(DB.gristATP)q.gr=DB.gristATP;if(AT)q.ap=AT.seuils();
    if(main){q.h=h;if(at)q.atp=at;const tx=window.TSCE&&TSCE.enClair(c,s);if(tx)q.tbx=tx}   // saisie à la main (prof-main.js) : pas de QR à lire, tout part en clair
    else Object.assign(q,G26.versQR(L.eleves,{atp:at,h,tb:window.TSCE?TSCE.pourQR(c,s):null,av:complet&&AT?AT.avatarsClasse(c):null,ids:window.G26AV?G26AV.AV.map(a=>a.id):null}))}
  const txt=await TTQR.encoder(!complet&&window.EPSCours&&EPSCours.leger?EPSCours.leger(q,['pal']):q);
  let svg;try{svg=TTQR.svgQR(txt)}catch(e){svg='<p class="avert">Liste trop longue pour un seul QR.</p>'}
  if(svgSeul)return svg;
  const d=document.createElement('div');d.className='qr-plein';
  d.innerHTML=`<div><h2>Classe ${esc(c)} · tennis de table</h2>${SQR.html('ttp',c,Array.from({length:9},(_,i)=>({v:String(i+1),n:'Séance '+(i+1),c:'S'+(i+1)})))}<p>Dans l’appli élève : Groupe → « Scanner le QR de la classe »</p><div class="qrbox">${svg}</div>${window.EPSCours&&EPSCours.boutonQR?EPSCours.boutonQR(c,complet):''}<button class="bt noir" type="button">Fermer</button></div>`;
  d.querySelector('button.bt.noir').onclick=()=>d.remove();document.body.appendChild(d);
}
if(window.EPSCours&&EPSCours.surQR)EPSCours.surQR((c,complet)=>qrDemarrage(c,undefined,false,complet));
/* rappel d'archivage : séances reçues pendant une année scolaire précédente (l'année commence le 15 août) */
const anneeSco=ms=>{const d=new Date(ms);return d.getFullYear()-((d.getMonth()<7||(d.getMonth()===7&&d.getDate()<15))?1:0)};
function rappelArchive(){if(typeof DEMO!=='undefined'&&DEMO)return '';const now=anneeSco(Date.now());let y=null;
  Object.values(DB.rec).forEach(r=>{if(r&&r.ts){const a=anneeSco(r.ts*1000);if(a<now&&(y==null||a<y))y=a}});
  return y==null?'':`<section class="carte rappel-archive"><h3>Nouvelle année scolaire</h3><p class="small">L’outil contient encore des séances de ${y}-${y+1}. Archive-les avant d’importer les classes de cette année : la sauvegarde est téléchargée, puis l’outil repart à zéro.</p><button class="bt" type="button" data-act="archiver">Archiver ${y}-${y+1} et repartir à zéro</button></section>`}
function vClasses(){
  const C=Object.keys(DB.classesL).sort();
  return `${window.EPSCours&&DB.classe?EPSCours.carteCours('Cours du jour · '+DB.classe,[['data-act="qrdem" data-v="'+esc(DB.classe)+'"','▦ QR du jour','à afficher en arrivant','bt act'],['data-act="vue" data-v="appel"','📋 Appel','absents et inaptes','bt'],['data-act="scanner"','📷 Scanner les QR','en fin de cours','bt noir']]):''}${!C.length?AVT('prof','Bienvenue ! Commence par importer la liste Pronote de ta classe.'):''}${rappelArchive()}<h2>Classes</h2>${!C.length&&window.ATPP?ATPP.carteBorne():''}
  <section class="carte"><h3>Importer une liste Pronote</h3>
    <p class="small muted">Pronote : liste des élèves de la classe → Exporter (xlsx, xls ou csv). Si le fichier a une colonne « Classe », plusieurs classes peuvent être importées d’un coup. Tu peux aussi coller la liste (un élève par ligne, « NOM Prénom »).</p>
    <div class="grille2"><div><label class="ch" for="cl-nom">Nom du groupe (Terminale, ex. Term13h) — vide en Seconde : chaque élève garde aussi sa classe Pronote du fichier</label><input id="cl-nom" type="text" placeholder="1G3"></div>
    <div><label class="ch">Fichier</label><label class="bt noir" for="cl-fic">Choisir le fichier Pronote</label><input id="cl-fic" type="file" accept=".xlsx,.xls,.csv,.ods,.txt" hidden multiple></div></div>
    <label class="ch" for="cl-txt">Ou coller la liste</label><textarea id="cl-txt" rows="4" placeholder="DUPONT Marie&#10;MARTIN Léo"></textarea>
    <div class="rangee" style="margin-top:8px"><button class="bt mini" type="button" data-act="clcoller">Importer la liste collée</button></div></section>
  ${window.ATPP&&C.some(c=>DB.classesL[c].pa==='g26')?ATPP.reglage():''}
  ${C.length?C.map(c=>{const L=DB.classesL[c];return `<section class="carte"><h3>${esc(c)} <span class="small muted">· ${L.eleves.length} élèves</span></h3>
    <label class="ch">Lien d’envoi en ligne de cette classe (Nuage, « Demande de fichier ») — jamais visible par les élèves</label>
    <input type="url" data-cl="${esc(c)}" class="cl-lien" value="${esc(L.lien)}" placeholder="https://nuage03.apps.education.fr/s/…">
    ${window.G6P?G6P.reglage(c):''}
    <div class="rangee" style="margin-top:10px"><button class="bt orange" type="button" data-act="qrdem" data-v="${esc(c)}">QR de démarrage</button>
      ${window.EPSCours&&EPSCours.pronoteResume?EPSCours.pronoteResume(c):''}<details><summary class="small">Voir la liste</summary><ol class="small">${L.eleves.map(n=>`<li>${esc(n)}${window.EPSCours&&EPSCours.pronoteTag?EPSCours.pronoteTag(c,n):''}</li>`).join('')}</ol></details>
      <button class="bt mini danger" type="button" data-act="clsuppr" data-v="${esc(c)}">Retirer la classe</button></div>
    <p class="small muted">Le QR du jour ne contient ni la liste ni le lien. Si tu les modifies, fais scanner une fois le <b>QR d’inscription</b> à tous les groupes (bouton « 📋 Nouveau téléphone ? » sous le QR).</p></section>`}).join(''):'<p class="muted">Aucune classe pour l’instant.</p>'}
  ${C.length&&window.ATPP&&!C.some(c=>DB.classesL[c].pa==='g26')?ATPP.carteBorne():''}
<section class="carte"><h3>🔑 Un groupe a oublié son code</h3><ol class="small"><li>Le groupe touche « Code oublié ? ». <b>Si un QR s’affiche</b> : scanne-le avec <b>Scanner</b> de cet outil, le code s’affiche en grand ; dis-le au groupe. Rien n’est perdu.</li><li><b>Sinon</b> (carnet pas encore protégé) : le groupe supprime son carnet, en crée un nouveau, et tu lui donnes le <b>QR de reprise</b> de chaque élève (Élèves → fiche).</li></ol><p class="small muted">Un groupe est protégé dès qu’il a scanné le QR de la classe (version de novembre 2026) puis ouvert son carnet avec son code : <b>fais rescanner le QR de la classe au prochain cours</b>. Garde ta sauvegarde : la clé qui lit les codes est dedans.</p></section>
  <section class="carte"><h3>Fin d’année</h3><p class="small muted">Télécharge une sauvegarde complète, puis vide l’outil pour la rentrée suivante.</p><button class="bt mini danger" type="button" data-act="archiver">Archiver l’année et repartir à zéro</button></section>`;
}
function vAppel(){
  const S=[...new Set(seancesClasse().map(Math.floor).concat([1,2,3,4,5,6,7,8,9]))].sort((a,b)=>a-b);
  if(!Number.isInteger(DB.seance))DB.seance=Math.floor(DB.seance);
  const R=resultatsPoules(),A=arbitrages(),L=eleves();
  if(!L.length)return `<h2>Appel</h2><p class="muted">Importe d’abord la liste de la classe (onglet Classes).</p>`;
  const K=L.map(k=>({k,nom:nomAffiche(k),auto:autoAp(k,DB.seance,R,A)}));
  const choix=`<div class="strip">${S.map(s=>`<button type="button" data-act="seance" data-v="${s}" class="${s===DB.seance?'ici':''}">${labS(s)}</button>`).join('')}</div>
  ${seancesClasse().includes(DB.seance)?'':'<p class="muted small">Rien n’a encore été reçu pour cette séance.</p>'}`;
  return apVue(DB.classe,String(DB.seance),'séance '+DB.seance,K,choix)+(window.TSCE&&AP_MODE!=='bilan'?TSCE.carteAppel():'')+groupesAppel(DB.seance)+
  `<p class="small muted">« Hors liste » : nom absent de la liste Pronote, à fusionner depuis sa fiche. Les absents et inaptes de l’appel ne comptent pas dans l’écart de rang ATP ; <b>fais l’appel avant de montrer le QR de démarrage</b>.</p>`;
}
const AP_ANCIEN={present:{s:'p'},retard:{s:'p',m:['retard']},tenue:{s:'p',m:['tenue']},oubli:{s:'p',m:['oubli']},disp:{s:'i'},absent:{s:'a'},abj:{s:'a',m:['just']}};
const APA={db:()=>DB,sauver:()=>sauver(),rendre:()=>{const y=scrollY;rendre();scrollTo(0,y)},
  lien:(k,nom)=>{const L=liste(),hl=L.length&&!L.some(n=>cleEleve(DB.classe,n)===k);return `<button type="button" class="ap-nom" data-act="fiche" data-k="${esc(k)}">${esc(nom)}</button>${hl?' <span class="badge">hors liste</span>'+(window.PLUS&&PLUS.suggestion?PLUS.suggestion(k):''):''}`},
  nom:k=>nomAffiche(k),nomSeance:s=>'séance '+s,autoTxt:'d’après les séances et poules reçues',
  ancien:(c,s,k)=>{const o=(DB.appel||{})[norm(c)+'|'+s+'|'+k];return o?AP_ANCIEN[o]||null:null},
  autoDe:(k,s)=>autoAp(k,+s,resultatsPoules(),arbitrages())};
/* lien vers le cahier de textes (résumés Pronote) de l'écran de cours du cycle */
const CAHIER_URL='https://yannickdartois-hue.github.io/cycle-tennis-de-table/index.html#cahier';
function cahierLien(){return `<a href="${CAHIER_URL}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:12px;min-height:56px;margin:10px 0 14px;padding:10px 14px;border-radius:14px;border:2px solid #334155;background:#fff;color:#1c2128;text-decoration:none;font-weight:800;font-size:17px"><span style="font-size:24px">📋</span><span>Cahier de textes · résumés à coller dans Pronote<small style="display:block;font-weight:400;font-size:14px;color:#5b6470">Ouvre l’écran de cours du cycle (texte de chaque séance, PDF, Word)</small></span></a>`}
/* ===================== Appel (chantier 10, 26/11/2026) =====================
   Repris du module d'appel de Demi-fond et mis à niveau. Code propre à cet outil (copie autonome). Ici, la liste des appréciations s'appelle APPR (APP est déjà pris par prof-oubli.js).
   4 statuts exclusifs : Présent · Absent · Inapte · Inapte partiel (absent ≠ inapte, partout).
   Précisions cumulables : en retard, oubli de tenue, absence justifiée, oubli d'envoi.
   Données : <base>.appel2['classe|séance'] = [ {d:'AAAA-MM-JJ', t, el:{ clé élève:{s,m:[],t} }} , … ]
   - la date est fixée au 1er appel de la séance ; les corrections modifient ce même appel ;
   - « Séance refaite aujourd'hui » ajoute un nouvel appel daté : les précédents sont gardés ;
   - toucher le statut actif le retire (retour au statut automatique ou « non renseigné »).
   L'adaptateur APA (défini juste avant ce bloc) relie le module à l'outil.
   Chantier 13 : « Bilan » de fin de cours = appréciation générale facultative (☹ 🙁 🙂 😃), champ « ap » (1 à 4)
   de la même entrée (élève × séance × date) : une seule par élève et par séance, modifiable, historique gardé.
   Ce n'est ni une note ni une évaluation de compétence : rien n'est calculé à partir d'elle.
   v2 (28/11/2026) : écran d'appel en grille d'étiquettes (voir apVue). */
const AP4=[['p','Présent','P'],['a','Absent','A'],['i','Inapte','I'],['ip','Inapte partiel','IP']];
const AP4N={p:'Présent',a:'Absent',i:'Inapte',ip:'Inapte partiel'};
const APPR=[[1,'☹','Pas bon','#dc2626','#fee2e2'],[2,'🙁','Moyen','#ea580c','#ffedd5'],[3,'🙂','Bien','#65a30d','#ecfccb'],[4,'😃','Très bien','#15803d','#dcfce7']];
const APPN={1:'Pas bon',2:'Moyen',3:'Bien',4:'Très bien'},APPE={1:'☹',2:'🙁',3:'🙂',4:'😃'};
let AP_MODE=(()=>{try{return localStorage.getItem('eps-ap-mode:'+location.pathname)||'appel'}catch(e){return 'appel'}})();
const APM={retard:'En retard',tenue:'Oubli de tenue',just:'Absence justifiée',oubli:'Oubli d’envoi'};
const apJour=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const apDateFr=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}catch(e){return d}};
function apBase(){const B=APA.db();return B.appel2=B.appel2||{}}
function apRecs(c,s){return apBase()[c+'|'+s]||[]}
function apRec(c,s){const L=apRecs(c,s);return L.length?L[L.length-1]:null}
/* statut final d'un élève : manuel (appel), sinon ancien appel (avant ce module), sinon automatique */
function apStatut(c,s,k,auto){
  const r=apRec(c,s),e=r&&r.el[k];
  if(e&&e.s)return {s:e.s,m:e.m||[],src:'appel'};
  const a=auto||{};
  if(e&&!e.s&&(e.m||[]).length)return {s:a.s||'',m:e.m,src:a.s?'auto':'',info:a.info};
  const o=APA.ancien&&APA.ancien(c,s,k);if(o&&o.s)return {s:o.s,m:o.m||[],src:'ancien'};
  return {s:a.s||'',m:[],src:a.s?'auto':'',info:a.info};
}
function apModifier(c,s,k,f){
  const B=apBase(),id=c+'|'+s,L=B[id]=B[id]||[];let r=L[L.length-1];
  if(!r){r={d:APA.dateDe?APA.dateDe(s):apJour(),t:Date.now(),el:{}};L.push(r)}
  const e=f(r.el[k]?{s:r.el[k].s||'',m:(r.el[k].m||[]).slice(),ap:r.el[k].ap||0}:{s:'',m:[],ap:0});
  if(e&&!e.ap)delete e.ap;
  if(e&&(e.s||e.m.length||e.ap)){e.t=Date.now();r.el[k]=e}else delete r.el[k];
  r.maj=Date.now();
}
function apRefaite(c,s){const B=apBase(),id=c+'|'+s,L=B[id]=B[id]||[];const r=L[L.length-1];if(r&&r.d===apJour())return false;L.push({d:apJour(),t:Date.now(),el:{},refaite:true});return true}
let AP_CTX=null;   /* contexte de l'écran d'appel affiché : {c,s,K:[{k,nom,auto}]} */
function apStyle(){if(document.getElementById('ap-style'))return;const st=document.createElement('style');st.id='ap-style';st.textContent=`
.ap-tete{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}
.ap-cpt{display:inline-block;padding:4px 10px;border-radius:999px;font-weight:800;font-size:14px;background:#eef2f6;color:#1c2128}
.ap-cpt.p{background:#dcfce7;color:#166534}.ap-cpt.a{background:#fee2e2;color:#991b1b}.ap-cpt.i{background:#e0e7ff;color:#3730a3}.ap-cpt.ip{background:#fef3c7;color:#92400e}.ap-cpt.n{background:#f1f5f9;color:#475569}
.ap-liste{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}
@media(min-width:760px){.ap-liste{grid-template-columns:1fr 1fr}}
.ap-l{border:2px solid #e2e8f0;border-radius:14px;padding:10px;background:#fff}
.ap-l.s-p{border-color:#86efac}.ap-l.s-a{border-color:#fca5a5}.ap-l.s-i{border-color:#a5b4fc}.ap-l.s-ip{border-color:#fcd34d}
.ap-n{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-bottom:8px}
.ap-nom{background:none;border:0;padding:0;font:inherit;font-weight:800;font-size:17px;color:#14181f;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:#cbd5e1}
.ap-info{font-size:13.5px;color:#475569}.ap-info.al{color:#b42318;font-weight:700}
.ap-b{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ap-b button{min-height:48px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;color:#14181f;font-family:inherit;font-weight:800;font-size:17px;line-height:1;cursor:pointer;padding:0 4px}
.ap-b button small{display:block;font-weight:600;font-size:11px;margin-top:2px}
.ap-b button[aria-pressed=true].p{background:#15803d;border-color:#15803d;color:#fff}.ap-b button[aria-pressed=true].a{background:#b91c1c;border-color:#b91c1c;color:#fff}
.ap-b button[aria-pressed=true].i{background:#4338ca;border-color:#4338ca;color:#fff}.ap-b button[aria-pressed=true].ip{background:#b45309;border-color:#b45309;color:#fff}
.ap-b button.auto{border-style:dashed}
.ap-m{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.ap-m button{min-height:40px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;color:#334155;font-family:inherit;font-weight:700;font-size:14px;padding:0 12px;cursor:pointer}
.ap-m button[aria-pressed=true]{background:#334155;border-color:#334155;color:#fff}
.ap-act{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.ap-act button{min-height:46px;border-radius:12px;border:2px solid #1c2128;background:#1c2128;color:#fff;font-family:inherit;font-weight:700;font-size:15px;padding:0 14px;cursor:pointer}
.ap-act button.sec{background:#fff;color:#1c2128;border-color:#cbd5e1}
.ap-date{font-size:14px;color:#475569;margin:4px 0}
.ap-hist{width:100%;border-collapse:collapse;font-size:14px}.ap-hist th,.ap-hist td{padding:5px 6px;border-top:1px solid #e2e8f0;text-align:center}.ap-hist th:first-child,.ap-hist td:first-child{text-align:left}
.ap-hw{overflow-x:auto}
.ap-mode{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0;max-width:560px}
.ap-mode button{min-height:48px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;color:#1c2128;font-family:inherit;font-weight:800;font-size:16px;cursor:pointer}
.ap-mode button[aria-pressed=true]{background:#1c2128;border-color:#1c2128;color:#fff}
.ap-s{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ap-s button{min-height:58px;border-radius:12px;border:2px solid #e2e8f0;background:#fff;color:#334155;font-family:inherit;cursor:pointer;padding:2px}
.ap-s button span{display:block;font-size:26px;line-height:1.1}.ap-s button small{display:block;font-size:12px;font-weight:700;margin-top:2px}
.ap-s button[aria-pressed=true]{color:#fff}
.ap-st{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:2px 8px;background:#eef2f6;color:#475569}
.ap-l.b-1{border-color:#fca5a5}.ap-l.b-2{border-color:#fdba74}.ap-l.b-3{border-color:#bef264}.ap-l.b-4{border-color:#86efac}`;document.head.appendChild(st)}
/* écran d'appel : c classe, s séance, sNom libellé, K [{k,nom,auto:{s,info,nonRecu}}], choix html du sélecteur de séance
   v2 (28/11/2026, à la demande de Yannick) : grille compacte d'étiquettes, tout le monde présent par défaut.
   Un toucher sur un nom fait défiler : Présent → Absent → Inapte → Inapte partiel → Présent.
   Appui long : fenêtre avec les 4 statuts, les précisions et le lien vers la fiche. */
let AP_FEN=null;   /* clé de l'élève dont la fenêtre (appui long) est ouverte */
const AP_CYCLE={p:'a',a:'i',i:'ip',ip:'p','':'a'};
const AP_ICO={retard:'⏰ retard',tenue:'👕 tenue',just:'✉️ justifié',oubli:'📤 oubli d’envoi'};
function apVue(c,s,sNom,K,choix){
  apStyle();apStyle2();AP_CTX={c,s,K};
  const r=apRec(c,s),L=K.map(x=>Object.assign({},x,{st:apStatut(c,s,x.k,x.auto)}));
  const n={p:0,a:0,i:0,ip:0,'':0};L.forEach(x=>n[x.st.s||'']++);
  const recus=K.filter(x=>!(x.auto&&x.auto.nonRecu)).length;
  const auj=apJour(),dateTxt=r?`Appel du <b>${esc(apDateFr(r.d))}</b>${r.d!==auj?' · <span class="ap-info al">ce n’est pas aujourd’hui</span>':''}${apRecs(c,s).length>1?` · ${apRecs(c,s).length} appels pour cette séance`:''}`:`Rien d’enregistré pour cette séance : ce sera daté d’aujourd’hui (${esc(apDateFr(auj))}).`;
  const modeHtml=`<div class="ap-mode" role="group" aria-label="Écran"><button type="button" data-apmode="appel" aria-pressed="${AP_MODE!=='bilan'}">📋 Appel</button><button type="button" data-apmode="bilan" aria-pressed="${AP_MODE==='bilan'}">🙂 Bilan de fin de cours</button></div>`;
  if(AP_MODE==='bilan')return apBilan(c,s,sNom,L,choix,dateTxt,modeHtml,K);
  const tuile=x=>{const st=x.st,sel=st.s||'',vu=sel||'p',auto=st.src!=='appel',m=st.m||[];
    const tip=`${AP4N[vu]}${!sel?' (par défaut)':auto?' (proposé '+(APA.autoTxt||'automatiquement')+')':''}`;
    return `<button type="button" class="ap-t t-${vu}${auto?' t-auto':''}${m.length?' t-m':''}" data-apt="${esc(x.k)}" title="${esc(x.nom)} : ${esc(tip)}" aria-label="${esc(x.nom)} : ${esc(tip)}">
      <span class="ap-tn">${esc(x.nom)}</span><span class="ap-ts">${{p:'P',a:'A',i:'I',ip:'IP'}[vu]}</span>${m.length?`<span class="ap-tm">${m.map(z=>AP_ICO[z]||z).join(' · ')}</span>`:''}</button>`};
  const nonR=n[''];
  return `<h2>Appel · ${esc(sNom)}</h2>${modeHtml}${choix||''}
   <p class="ap-date">${dateTxt}</p>
   <div class="ap-tete2"><span class="ap-cpt p">${n.p+nonR} présent${n.p+nonR>1?'s':''}</span><span class="ap-cpt a">${n.a} absent${n.a>1?'s':''}</span><span class="ap-cpt i">${n.i} inapte${n.i>1?'s':''}</span><span class="ap-cpt ip">${n.ip} inapte${n.ip>1?'s':''} partiel${n.ip>1?'s':''}</span><span class="ap-recus">📥 ${recus} carnet${recus>1?'s':''} reçu${recus>1?'s':''} sur ${K.length}</span></div>
   <p class="ap-aide">Tout le monde est présent. <b>Touche un nom</b> : Absent → Inapte → Inapte partiel → Présent. <b>Appui long</b> : retard, tenue, absence justifiée, fiche de l’élève.</p>
   <div class="ap-grille">${L.map(tuile).join('')}</div>
   <p class="ap-leg"><span><i class="lp"></i>P présent</span><span><i class="la"></i>A absent</span><span><i class="li"></i>I inapte</span><span><i class="lip"></i>IP inapte partiel</span><span>Pointillés : statut proposé, pas encore confirmé</span></p>
   <div class="ap-act2">${nonR?`<button type="button" class="ap-fin" data-apx="tous">✓ Appel terminé : ${nonR} présent${nonR>1?'s':''} à enregistrer</button>`:`<span class="ap-ok">✓ Appel enregistré</span>`}<button type="button" class="sec" data-apmode="bilan">🙂 Bilan</button></div>
   <div class="ap-act">${r&&r.d!==auj&&!APA.sansRefaite?'<button type="button" class="sec" data-apx="refaite">📅 Séance refaite aujourd’hui (nouvel appel)</button>':''}<button type="button" class="sec" data-apx="csv">⬇ Exporter l’appel (CSV)</button></div>
   ${apRecap(c,K)}${AP_FEN?apFen(L.find(x=>x.k===AP_FEN)):''}`;
}
/* fenêtre de l'appui long : 4 statuts, précisions, fiche */
function apFen(x){if(!x)return '';const st=x.st,sel=st.s||'p',m=st.m||[];
  const pm=sel==='a'?['just']:['retard','tenue'];if(x.auto&&x.auto.nonRecu&&sel!=='a')pm.push('oubli');m.forEach(z=>{if(!pm.includes(z))pm.push(z)});
  return `<div class="ap-voile" data-apfx="1"><div class="ap-fen" role="dialog" aria-label="${esc(x.nom)}"><div class="ap-fh"><b>${esc(x.nom)}</b><button type="button" class="ap-fx" data-apfx="1" aria-label="Fermer">✕</button></div>
   <div class="ap-f4">${AP4.map(([v,l,ab])=>`<button type="button" class="${v}${sel===v?' on':''}" data-ap4="${esc(x.k)}|${v}" aria-pressed="${sel===v}">${ab}<small>${l}</small></button>`).join('')}</div>
   <div class="ap-fm">${pm.map(z=>`<button type="button" class="${m.includes(z)?'on':''}" data-apm="${esc(x.k)}|${z}" aria-pressed="${m.includes(z)}">${AP_ICO[z]||APM[z]}</button>`).join('')}</div>
   <div class="ap-ff">${APA.lien(x.k,'📄 Fiche de l’élève')}${x.auto&&x.auto.info?`<span class="ap-info">${esc(x.auto.info)}</span>`:x.auto&&x.auto.nonRecu?'<span class="ap-info">carnet pas encore reçu</span>':''}</div></div></div>`}
function apStyle2(){if(document.getElementById('ap-style2'))return;const st=document.createElement('style');st.id='ap-style2';st.textContent=`
.ap-tete2{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid #dde2e8;border-radius:16px;padding:10px 12px;margin:8px 0}
.ap-tete2 .ap-cpt{font-size:16px;padding:6px 12px}.ap-tete2 .ap-cpt.i{background:#ffedd5;color:#9a3412}.ap-tete2 .ap-cpt.ip{background:#fef9c3;color:#854d0e}
.ap-recus{margin-left:auto;font-size:15px;color:#5b6470}
.ap-aide{font-size:15px;color:#5b6470;margin:4px 2px 10px;line-height:1.35}
.ap-grille{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(min-width:620px){.ap-grille{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:760px){.ap-grille{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}}
.ap-t{position:relative;min-height:58px;border-radius:14px;border:2px solid #cfe9d6;background:#fff;padding:8px 44px 8px 12px;text-align:left;font:inherit;font-weight:700;font-size:16px;line-height:1.15;color:#1c2128;display:flex;flex-direction:column;justify-content:center;cursor:pointer;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.ap-tn{overflow-wrap:anywhere}
.ap-ts{position:absolute;right:8px;top:50%;transform:translateY(-50%);min-width:30px;height:30px;padding:0 4px;border-radius:999px;display:grid;place-items:center;font-weight:900;font-size:14px;background:#e7f6ec;color:#15803d}
.ap-tm{display:block;font-size:12.5px;font-weight:700;margin-top:3px;opacity:.95}
.ap-t.t-a{background:#b42318;border-color:#b42318;color:#fff}.ap-t.t-a .ap-ts{background:#fff;color:#b42318}
.ap-t.t-i{background:#ea580c;border-color:#ea580c;color:#fff}.ap-t.t-i .ap-ts{background:#fff;color:#c2410c}
.ap-t.t-ip{background:#facc15;border-color:#eab308;color:#1c2128}.ap-t.t-ip .ap-ts{background:#fff;color:#854d0e}
.ap-t.t-auto{border-style:dashed}.ap-t.t-auto.t-a,.ap-t.t-auto.t-i,.ap-t.t-auto.t-ip{opacity:.82}
.ap-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13.5px;color:#5b6470;margin:10px 2px}.ap-leg i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.ap-leg .lp{background:#15803d}.ap-leg .la{background:#b42318}.ap-leg .li{background:#ea580c}.ap-leg .lip{background:#facc15}
.ap-act2{display:flex;gap:10px;margin:12px 0 6px;align-items:stretch}
.ap-act2 .ap-fin{flex:1;min-height:56px;border-radius:14px;border:0;background:#15803d;color:#fff;font:inherit;font-weight:800;font-size:17px;cursor:pointer}
.ap-act2 .ap-ok{flex:1;display:grid;place-items:center;min-height:56px;border-radius:14px;background:#dcfce7;color:#166534;font-weight:800;font-size:17px}
.ap-act2 .sec{min-height:56px;border-radius:14px;border:2px solid #1c2128;background:#fff;font:inherit;font-weight:800;font-size:16px;padding:0 16px;cursor:pointer}
.ap-voile{position:fixed;inset:0;z-index:2147483000;background:rgba(15,20,30,.45);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:620px){.ap-voile{align-items:center}}
.ap-fen{background:#fff;color:#1c2128;border-radius:22px 22px 0 0;padding:16px 16px 24px;width:100%;max-width:520px;max-height:90vh;overflow:auto}
@media(min-width:620px){.ap-fen{border-radius:22px}}
.ap-fh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.ap-fh b{font-size:21px}
.ap-fx{min-width:46px;min-height:46px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;font-size:18px;cursor:pointer}
.ap-f4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
.ap-f4 button{min-height:60px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;font:inherit;font-weight:900;font-size:18px;cursor:pointer;line-height:1.1}.ap-f4 small{display:block;font-size:12px;font-weight:700}
.ap-f4 .p.on{background:#15803d;border-color:#15803d;color:#fff}.ap-f4 .a.on{background:#b42318;border-color:#b42318;color:#fff}.ap-f4 .i.on{background:#ea580c;border-color:#ea580c;color:#fff}.ap-f4 .ip.on{background:#facc15;border-color:#eab308}
.ap-fm{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.ap-fm button{min-height:46px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;font:inherit;font-weight:700;font-size:15px;padding:0 14px;cursor:pointer}.ap-fm .on{background:#e0f2fe;border-color:#0369a1;color:#0369a1}
.ap-ff{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.ap-ff .ap-nom{min-height:46px;border-radius:12px;border:2px solid #1c2128;background:#fff;padding:0 14px;font:inherit;font-weight:800;cursor:pointer}
/* bilan : la carte d'un élève absent ou inapte prend la couleur de son statut (comme la grille d'appel) */
.ap-l.bs-a{background:#b42318;border-color:#b42318;color:#fff}.ap-l.bs-i{background:#ea580c;border-color:#ea580c;color:#fff}.ap-l.bs-ip{background:#facc15;border-color:#eab308;color:#1c2128}
.ap-l.bs-a .ap-nom,.ap-l.bs-i .ap-nom,.ap-l.bs-a .ap-info,.ap-l.bs-i .ap-info{color:#fff}.ap-l.bs-ip .ap-nom,.ap-l.bs-ip .ap-info{color:#1c2128}
.ap-l.bs-a .ap-st,.ap-l.bs-i .ap-st,.ap-l.bs-ip .ap-st{background:#fff;font-weight:800}.ap-l.bs-a .ap-st{color:#b42318}.ap-l.bs-i .ap-st{color:#c2410c}.ap-l.bs-ip .ap-st{color:#854d0e}
:root[data-theme="dark"] .ap-tete2,:root[data-theme="dark"] .ap-t:not(.t-a):not(.t-i):not(.t-ip),:root[data-theme="dark"] .ap-fen{background:#161b22;color:#e6edf3;border-color:#2a313b}
`;document.head.appendChild(st)}
/* toucher = statut suivant ; appui long (0,5 s) = fenêtre */
let AP_LONG=null,AP_LONGFAIT=false;
document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('[data-apt]');if(!t)return;AP_LONGFAIT=false;clearTimeout(AP_LONG);
  AP_LONG=setTimeout(()=>{AP_LONGFAIT=true;AP_FEN=t.dataset.apt;try{navigator.vibrate&&navigator.vibrate(15)}catch(x){}APA.rendre()},500)},true);
['pointerup','pointercancel','pointerleave'].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(AP_LONG),true));
document.addEventListener('scroll',()=>clearTimeout(AP_LONG),true);
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('[data-apt]'))e.preventDefault()},true);
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-apt],[data-ap4],[data-apfx]');if(!b||!AP_CTX)return;
  if(b.dataset.apfx!=null){if(e.target.closest('.ap-fen')&&!e.target.closest('.ap-fx'))return;e.preventDefault();e.stopPropagation();AP_FEN=null;APA.rendre();return}
  e.preventDefault();e.stopPropagation();const {c,s,K}=AP_CTX;
  if(b.dataset.apt!=null){if(AP_LONGFAIT){AP_LONGFAIT=false;return}
    const k=b.dataset.apt,x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto),nx=AP_CYCLE[st.s||''];
    apModifier(c,s,k,en=>{en.s=nx;if(nx!=='a')en.m=en.m.filter(m=>m!=='just');else en.m=en.m.filter(m=>m==='just');return en})}
  else{const v=b.dataset.ap4,i=v.lastIndexOf('|'),k=v.slice(0,i),val=v.slice(i+1);
    apModifier(c,s,k,en=>{en.s=val;if(val!=='a')en.m=en.m.filter(m=>m!=='just');else en.m=en.m.filter(m=>m==='just');return en})}
  APA.sauver();APA.rendre();
},true);
/* Bilan de fin de cours : une appréciation facultative par élève (un toucher ; re-toucher l'enlève) */
function apBilan(c,s,sNom,L,choix,dateTxt,modeHtml,K){
  const r=apRec(c,s),apDe=k=>(r&&r.el[k]&&r.el[k].ap)||0;const n={0:0,1:0,2:0,3:0,4:0};
  L.forEach(x=>{if(x.st.s!=='a')n[apDe(x.k)]++});
  const ligne=x=>{const v=apDe(x.k),abs=x.st.s==='a';
    return `<li class="ap-l${v?' b-'+v:''}${x.st.s&&x.st.s!=='p'?' bs-'+x.st.s:''}"><div class="ap-n">${APA.lien(x.k,x.nom)}${x.st.s?`<span class="ap-st">${AP4N[x.st.s]}</span>`:''}</div>
      ${abs?'<p class="ap-info">Absent : pas d’appréciation.</p>':`<div class="ap-s" role="group" aria-label="Appréciation de ${esc(x.nom)}">${APPR.map(([q,e,l,col,bg])=>`<button type="button" data-apa="${esc(x.k)}|${q}" aria-pressed="${v===q}" title="${l}" style="${v===q?`background:${col};border-color:${col}`:`background:${bg}`}"><span aria-hidden="true">${e}</span><small>${l}</small></button>`).join('')}</div>`}</li>`};
  return `<h2>Bilan · ${esc(sNom)}</h2>${modeHtml}${choix||''}
   <p class="ap-date">${dateTxt}</p>
   <p class="small">Appréciation générale de la séance, <b>facultative</b> : un toucher par élève, re-toucher pour l’enlever. Ce n’est ni une note ni une évaluation de compétence.</p>
   <div class="ap-tete">${APPR.map(([q,e,l,col,bg])=>`<span class="ap-cpt" style="background:${bg};color:${col}">${e} ${l} ${n[q]}</span>`).join('')}${n[0]?`<span class="ap-cpt n">Sans appréciation ${n[0]}</span>`:''}</div>
   <ul class="ap-liste">${L.map(ligne).join('')}</ul>
   <p class="small muted">Gardé avec l’appel de la séance (même date) : changer de séance ou corriger plus tard n’efface rien. Hors connexion, sur l’appareil et dans la sauvegarde.</p>
   ${apRecap(c,K)}`;
}
/* récapitulatif du cycle pour la classe : par élève, nombre de séances par statut et précisions */
function apRecap(c,K){
  const B=apBase(),ids=Object.keys(B).filter(id=>id.slice(0,id.lastIndexOf('|'))===c);if(!ids.length)return '';
  const ordre=ids.map(id=>{const L=B[id];return [id,L.length?L[0].d:'']}).sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0).map(x=>x[0]);
  const apSuite=k=>ordre.map(id=>apRecs(id.slice(0,id.lastIndexOf('|')),id.slice(id.lastIndexOf('|')+1)).map(r=>r.el[k]&&r.el[k].ap).filter(Boolean)).flat();
  const rows=K.map(x=>{const t={a:0,i:0,ip:0,just:0,retard:0,tenue:0,ap:apSuite(x.k)};ids.forEach(id=>{const s=id.slice(id.lastIndexOf('|')+1);const st=apStatut(c,s,x.k,(APA.autoDe&&APA.autoDe(x.k,s))||null);if(t[st.s]!=null&&st.s!=='p')t[st.s]++;(st.m||[]).forEach(m=>{if(t[m]!=null)t[m]++})});return [x,t]}).filter(([,t])=>Object.entries(t).some(([q,v])=>q==='ap'?v.length:v));
  return `<details><summary><b>Récapitulatif de la classe</b> (${ids.length} séance${ids.length>1?'s':''} avec appel)</summary>${rows.length?`<div class="ap-hw"><table class="ap-hist"><tr><th>Élève</th><th>Abs.</th><th>dont just.</th><th>Inapte</th><th>Inapte part.</th><th>Retards</th><th>Tenue</th><th>Bilans (séance par séance)</th></tr>${rows.map(([x,t])=>`<tr><td>${esc(x.nom)}</td><td>${t.a||''}</td><td>${t.just||''}</td><td>${t.i||''}</td><td>${t.ip||''}</td><td>${t.retard||''}</td><td>${t.tenue||''}</td><td style="white-space:nowrap" title="${t.ap.map(q=>APPN[q]).join(', ')}">${t.ap.map(q=>APPE[q]).join(' ')}</td></tr>`).join('')}</table></div>`:'<p class="small">Rien à signaler : tous présents, aucun bilan.</p>'}</details>`;
}
function apCSV(c){
  const B=apBase(),L=[['Classe','Séance','Date','Élève','Statut','Précisions','Appréciation (bilan)','Modifié le']];
  Object.keys(B).filter(id=>id.slice(0,id.lastIndexOf('|'))===c).forEach(id=>{const s=id.slice(id.lastIndexOf('|')+1);B[id].forEach(r=>Object.entries(r.el).forEach(([k,e])=>L.push([c,APA.nomSeance?APA.nomSeance(s):s,r.d,APA.nom(k),AP4N[e.s]||'',(e.m||[]).map(m=>APM[m]).join(' + '),e.ap?APPN[e.ap]:'',e.t?new Date(e.t).toLocaleString('fr-FR'):''])))});
  const txt='﻿'+L.map(r=>r.map(v=>{v=String(v==null?'':v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download='appel_'+String(c).replace(/[^\w-]+/g,'_')+'_'+apJour()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-ap],[data-apm],[data-apx],[data-apa],[data-apmode]');if(!b||!AP_CTX)return;
  e.preventDefault();e.stopPropagation();const {c,s,K}=AP_CTX;
  if(b.dataset.ap!=null){const v=b.dataset.ap,i=v.lastIndexOf('|'),k=v.slice(0,i),val=v.slice(i+1),x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto);
    apModifier(c,s,k,en=>{en.s=st.src==='appel'&&st.s===val?'':val;if(en.s!=='a')en.m=en.m.filter(m=>m!=='just');if(en.s==='a')en.m=en.m.filter(m=>m==='just');return en})}
  else if(b.dataset.apm!=null){const v=b.dataset.apm,i=v.lastIndexOf('|'),k=v.slice(0,i),m=v.slice(i+1),x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto);
    apModifier(c,s,k,en=>{if(!en.s)en.s=st.s||'p';const j=en.m.indexOf(m);if(j>=0)en.m.splice(j,1);else en.m.push(m);return en})}
  else if(b.dataset.apmode!=null){AP_MODE=b.dataset.apmode==='bilan'?'bilan':'appel';try{localStorage.setItem('eps-ap-mode:'+location.pathname,AP_MODE)}catch(x){}}
  else if(b.dataset.apa!=null){const v=b.dataset.apa,i=v.lastIndexOf('|'),k=v.slice(0,i),q=+v.slice(i+1);
    if(apStatut(c,s,k,(K.find(y=>y.k===k)||{}).auto).s==='a')return;apModifier(c,s,k,en=>{en.ap=en.ap===q?0:q;return en})}
  else if(b.dataset.apx==='tous'){K.forEach(x=>{if(!apStatut(c,s,x.k,x.auto).s)apModifier(c,s,x.k,en=>{en.s='p';return en})})}
  else if(b.dataset.apx==='refaite'){if(!confirm('Nouvel appel daté d’aujourd’hui pour cette séance ? L’appel précédent est gardé dans l’historique.'))return;apRefaite(c,s)}
  else if(b.dataset.apx==='csv'){apCSV(c);return}
  APA.sauver();APA.rendre();
},true);
/* ===================== fin du module Appel ===================== */


/* ---------- Groupes : qui n'a pas envoyé ? ---------- */
const cleGroupe=L=>L.map(cleEleveC).sort().join('#');
function cleEleveC(n){return cleEleve(DB.classe,n)}
function groupesAppel(n){
  const recs=recsClasse(),recu=new Set(recs.filter(r=>Math.floor(r.seance)===n).map(r=>r.k));
  poulesClasse().filter(p=>Math.floor(p.seance)===n).forEach(p=>p.joueurs.concat(p.arbDisp?[p.arbDisp]:[]).forEach(j=>recu.add(cleEleveC(j))));
  // groupes qui ont envoyé cette séance
  const env={};recs.filter(r=>r.seance===n&&r.groupe).forEach(r=>{const g=cleGroupe(r.groupe);(env[g]=env[g]||{noms:r.groupe,src:new Set,ts:0}).src.add(r.src==='qr'?'QR':'en ligne');env[g].ts=Math.max(env[g].ts,r.ts||0)});
  // dernier groupe connu de chaque élève avant cette séance
  const dernier={};recs.filter(r=>r.seance<n&&r.groupe).sort((a,b)=>a.seance-b.seance).forEach(r=>dernier[r.k]={noms:r.groupe,s:r.seance});
  const manq={};Object.entries(dernier).forEach(([k,g])=>{if(recu.has(k))return;const c=cleGroupe(g.noms);(manq[c]=manq[c]||{noms:g.noms,s:g.s,qui:[]}).qui.push(k)});
  // joueurs présents en poule (saisie d'un autre groupe) mais dont la séance n'est pas arrivée
  const aSeance=new Set(recs.filter(r=>Math.floor(r.seance)===n).map(r=>r.k)),pouleSeule={};
  Object.entries(dernier).forEach(([k,g])=>{if(!recu.has(k)||aSeance.has(k))return;const c=cleGroupe(g.noms);(pouleSeule[c]=pouleSeule[c]||{noms:g.noms,qui:[]}).qui.push(k)});
  const E=Object.values(env),M=Object.values(manq),PS=Object.values(pouleSeule);
  if(!E.length&&!M.length&&!PS.length)return '';
  const heure=t=>t?new Date(t*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
  return `<section class="carte"><h3>Groupes · séance ${n}</h3>
    ${M.length?`<p style="color:var(--alerte)"><b>⚠ Rien reçu de :</b></p><ul>${M.map(g=>`<li><b>${g.qui.map(k=>esc(nomAffiche(k))).join(' · ')}</b> <span class="small muted">(groupe de la séance ${g.s} : ${g.noms.map(esc).join(', ')})</span></li>`).join('')}</ul><p class="small muted">Absents ou envoi oublié ? Le carnet reste sur leur tablette : il suffit de rouvrir la séance ${n} et d’envoyer.</p>`:''}
    ${PS.length?`<p style="color:var(--alerte)"><b>⚠ Poule reçue, mais séance non envoyée :</b></p><ul>${PS.map(g=>`<li><b>${g.qui.map(k=>esc(nomAffiche(k))).join(' · ')}</b> <span class="small muted">(groupe : ${g.noms.map(esc).join(', ')})</span></li>`).join('')}</ul><p class="small muted">Leurs exercices et leur étoile sont restés sur leur tablette : demande-leur d’envoyer la séance ${n}.</p>`:''}
    ${E.length?`<p><b>✓ Ont envoyé :</b></p><ul class="small">${E.map(g=>`<li>${g.noms.map(esc).join(' · ')} — ${[...g.src].join(' + ')} ${heure(g.ts)}</li>`).join('')}</ul>`:''}</section>`;
}

/* ---------- Copies de secours des carnets (chiffrées pour le prof) ---------- */
const b64u=u=>{let x='';new Uint8Array(u).forEach(c=>x+=String.fromCharCode(c));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const deb64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function clePublique(){
  if(!crypto.subtle)return '';
  if(!DB.cle){const p=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);
    DB.cle={pub:b64u(await crypto.subtle.exportKey('raw',p.publicKey)),priv:await crypto.subtle.exportKey('jwk',p.privateKey)};sauver()}
  return DB.cle.pub;
}
async function ouvrirSecours(o){
  if(!DB.cle)throw new Error('Copie de secours : clé du professeur absente (restaure ta sauvegarde).');
  const priv=await crypto.subtle.importKey('jwk',DB.cle.priv,{name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
  const pub=await crypto.subtle.importKey('raw',deb64(o.epk),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const cle=await crypto.subtle.deriveKey({name:'ECDH',public:pub},priv,{name:'AES-GCM',length:256},false,['decrypt']);
  try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:deb64(o.iv)},cle,deb64(o.data)))}
  catch(e){throw new Error('Copie de secours chiffrée avec une autre clé (autre appareil prof ?).')}
}
async function importerSecours(o){
  const txt=await ouvrirSecours(o),c=JSON.parse(txt);if(!c.carnetTT)throw new Error('Copie de secours illisible');
  DB.secours=DB.secours||{};const id=norm(o.classe)+'|'+(o.noms||[]).map(norm).sort().join('#'),old=DB.secours[id];
  if(old&&(old.seance>o.seance||(old.seance===o.seance&&old.date>o.date)))return;
  DB.secours[id]={classe:o.classe,noms:o.noms,seance:o.seance,date:o.date,epk:o.epk,iv:o.iv,data:o.data};
}
function vSecours(){
  const L=Object.entries(DB.secours||{}).filter(([,x])=>!DB.classe||norm(x.classe)===norm(DB.classe)).sort((a,b)=>a[1].noms.join().localeCompare(b[1].noms.join(),'fr'));
  return `<section class="carte"><h3>Copies de secours des carnets</h3>
    <p class="small muted">À chaque envoi en ligne, le carnet complet du groupe arrive aussi, chiffré : seul cet outil (ta clé) peut l’ouvrir. Si une tablette est perdue ou réinitialisée, télécharge le carnet ici puis, sur la nouvelle tablette : Mon groupe → « Reprendre un carnet ». Les élèves choisiront un nouveau code.</p>
    ${L.length?`<ul>${L.map(([id,x])=>`<li><b>${x.noms.map(esc).join(' · ')}</b> <span class="small muted">${esc(x.classe)} · séance ${x.seance} · ${esc(x.date)}</span> <button class="bt mini" type="button" data-act="secours" data-v="${esc(id)}">Télécharger le carnet</button></li>`).join('')}</ul>`:'<p class="muted small">Aucune copie reçue pour l’instant (elles arrivent avec l’envoi en ligne, après le QR de démarrage).</p>'}
    ${DB.cle?'':'<p class="small avert">La clé est créée au premier « QR de démarrage » : garde une sauvegarde de l’outil, sans elle les copies ne s’ouvrent plus.</p>'}</section>`;
}
async function telechargerSecours(id){
  const x=DB.secours&&DB.secours[id];if(!x)return;
  try{const txt=await ouvrirSecours(x);telecharger('carnet_'+x.classe+'_'+x.noms.map(n=>n.split(/\s+/)[0]).join('-')+'.json',txt,'application/json')}
  catch(e){alert(e.message||e)}
}

/* ---------- Export CSV ---------- */
function csv(lignes){lignes=window.EPSCours&&EPSCours.colPronote?EPSCours.colPronote(lignes):lignes;return '﻿'+lignes.map(l=>l.map(v=>{v=v==null?'':String(v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n')}
const dec=x=>x==null?'':String(x).replace('.',',');
function telecharger(nom,texte,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texte],{type:type||'text/csv;charset=utf-8'}));a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
function exporter(type){
  const R=resultatsPoules(),L=eleves(),cl=DB.classe||'classe',slug=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'');
  let rows;
  if(type==='bilan'){
    const CC=classementCycle(R),A=arbitrages(),Ss=seancesClasse();
    rows=[['Classe','Élève','Classement du cycle','Rang classe moyen','Absences','Dispenses','Retards','Oublis de tenue','Séances jouées','Matchs','Victoires','Défaites','% victoires','Manches gagnées','Manches perdues','Points gagnés','Points perdus','Poule moyenne','Meilleure poule','Dernière poule','Rang moyen','Séances de travail','Exercices','Niveaux vert ou vert foncé','Changements d’axe non validés','Matchs à thème validés']];
    L.forEach(k=>{const t=bilanEleve(k,R),cc=CC[k],st=Ss.map(s=>statut(k,s,R,A).c);rows.push([DB.classe,nomAffiche(k),cc?cc.place:'',cc?dec(cc.moy):'',st.filter(v=>v==='absent'||v==='abj').length,st.filter(v=>v==='disp').length,st.filter(v=>v==='retard').length,st.filter(v=>v==='tenue').length,t.seances,t.matchs,t.v,t.d,t.pctV,t.complet?t.mg:'',t.complet?t.mp:'',t.complet?t.pg:'',t.complet?t.pp:'',dec(t.pouleMoy),t.meilleure,t.derniere,dec(t.rangMoy),t.travail,t.exos,t.verts,t.chg,t.mtValides.map(a=>COURT[a]).join(', ')])});
  }else if(type==='tournoi'){
    const RC=rangsClasse(R);
    rows=[['Classe','Élève','Séance','Rang dans la classe','Poule','Rang','Joueurs','Points','Victoires','Défaites','Manches gagnées','Manches perdues','Points gagnés','Points perdus','Ensuite','Arbitrages']];
    L.forEach(k=>Object.entries(R[k]||{}).sort((a,b)=>a[0]-b[0]).forEach(([s,x])=>rows.push([DB.classe,nomAffiche(k),s,(RC.rangs[k]||{})[s]||'',x.num,x.rang,x.n,x.pts,x.v,x.d,x.mg,x.mp,x.pg,x.pp,x.mv,x.arb||''])));
  }else{
    rows=[['Classe','Élève','Séance','Date','Dispensé','Axe 1','Axe 2','Exercice','Titre','Niveau','Critère atteint','Remarque','Matchs à thème validés ce jour','Changements d’axe','Bilan']];
    recsClasse().sort((a,b)=>triNom(nomAffiche(a.k),nomAffiche(b.k))||a.seance-b.seance).forEach(r=>{
      const base=[DB.classe,nomAffiche(r.k),r.seance,r.date||'',r.disp?'oui':'',COURT[(r.axes[0]||{}).k]||'',COURT[(r.axes[1]||{}).k]||''];
      const fin=[r.axes.filter(a=>a.val).map(a=>COURT[a.k]).join(', '),r.chg.map(c=>(COURT[c.de]||c.de)+' → '+(COURT[c.vers]||c.vers||'')+' ('+c.motif+')').join(' ; '),r.bilan];
      if(!r.ex.length)rows.push(base.concat(['','','','','']).concat(fin));
      r.ex.forEach(e=>{const i=exInfo(e.n);rows.push(base.concat([e.n,i?i.e.t:'',e.niv?GA.deg[e.niv-1]:'',e.niv?critere(e.n,e.niv):'',e.rq]).concat(fin))});
    });
  }
  telecharger('TT_'+slug(cl)+'_'+type+'.csv',csv(rows));
}

/* ---------- Évènements ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;
  switch(a){
    case 'vue':DB.vue=v;break;
    case 'secours':telechargerSecours(v);return;
    case 'seance':DB.seance=+v;break;
    case 'fiche':DB.eleve=b.dataset.k;DB.vue='fiche';window.scrollTo(0,0);break;
    case 'scanner':{let n0=0;SCX=null;TTQR.scanner(async t=>{const q=await TTQR.decoder(t);const r=importerQR(q);n0++;sauver();return '✓ '+r},{continu:true,titre:'QR codes des élèves',aide:'Montre les QR un par un devant la caméra.',reste:resteScan,onClose:n=>{if(n)journal(n+' QR code'+(n>1?'s':'')+' scanné'+(n>1?'s':''));choisirClasseParDefaut();sauver();rendre();if(n)proposerSauvegarde()}});return}
    case 'sauvegarde':DB.saveAt=Date.now();sauver();telecharger('TT_prof_sauvegarde_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(Object.assign({ttProf:1},DB)),'application/json');return;
    case 'effacer':if(!confirm('Effacer toutes les données de l’outil sur cet appareil ? (Exporte d’abord une sauvegarde.)'))return;DB=vide();break;
    case 'csv':exporter(v);return;
    case 'tri':DB.tri=v;break;
    case 'version':{const id=b.dataset.id,x=DB.poulesAlt[id][+v];DB.poules[id]=Object.assign({},x,{choisi:true});break}
    case 'imprimer':window.print();return;
    case 'qrdem':qrDemarrage(v);return;
    case 'reprise':qrReprise(b.dataset.k);return;
    case 'clcoller':importerListe([],$('#cl-txt').value,$('#cl-nom').value.trim());return;
    case 'clsuppr':if(!confirm('Retirer la liste de la classe '+v+' ? (Les séances reçues sont gardées.)'))return;delete DB.classesL[v];choisirClasseParDefaut();break;
    case 'archiver':{if(!confirm('Télécharger la sauvegarde de l’année puis tout effacer ?'))return;
      telecharger('TT_prof_archive_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(Object.assign({ttProf:1},DB)),'application/json');
      setTimeout(()=>{if(confirm('La sauvegarde est-elle bien enregistrée ? Effacer maintenant ?')){DB=vide();DB.vue='classes';sauver();rendre()}},800);return}
    case 'fusionner':{const src=$('#fusion').value,dst=DB.eleve;if(!src)return;
      if(!confirm('Fusionner « '+nomAffiche(src)+' » dans « '+nomAffiche(dst)+' » ?'))return;
      DB.alias[src]=dst;Object.keys(DB.rec).forEach(id=>{const r=DB.rec[id];if(r.k===src){delete DB.rec[id];const nid=dst+'|'+r.seance;if(!DB.rec[nid]||(DB.rec[nid].ts||0)<(r.ts||0))DB.rec[nid]=Object.assign(r,{k:dst})}});break}
    default:if(window.PLUS&&PLUS.clic&&PLUS.clic(a,b,e)===false)return;if(!(window.PLUS&&PLUS.actions&&PLUS.actions.includes(a)))return;
  }
  sauver();rendre();
});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.id==='selClasse'){DB.classe=t.value==='(sans classe)'?'':t.value;DB.eleve=null;if(DB.vue==='fiche')DB.vue='eleves';sauver();rendre()}
  if(t.id==='fic'&&t.files.length){await importerFichiers([...t.files]);t.value=''}
  if(t.id==='cl-fic'&&t.files.length){try{await importerListe([...t.files],'',$('#cl-nom').value.trim())}catch(x){alert('Fichier illisible : '+(x.message||x))}t.value=''}
  if(t.classList&&t.classList.contains('cl-lien')){const c=t.dataset.cl,u=t.value.trim();if(u&&!/^https:\/\//.test(u)){alert('Le lien doit commencer par https://');return}DB.classesL[c].lien=u;sauver()}
  if(window.PLUS&&PLUS.change&&PLUS.change(t))return;
  if(t.dataset&&t.dataset.appel!=null){const id=norm(DB.classe)+'|'+DB.seance+'|'+t.dataset.appel;if(t.value)DB.appel[id]=t.value;else delete DB.appel[id];sauver();rendre()}
  if(t.id==='resto'&&t.files[0]){try{const o=JSON.parse(await EPSCoffre.lireFichier(t.files[0]));if(!o.ttProf)throw 0;if(!confirm('Remplacer les données de cet appareil par cette sauvegarde ?'))return;delete o.ttProf;DB=Object.assign(vide(),o);sauver();rendre()}catch(x){alert('Ce fichier n’est pas une sauvegarde de l’outil prof.')}}
});
['dragover','drop'].forEach(ev=>document.addEventListener(ev,e=>{e.preventDefault();if(ev==='drop'&&e.dataTransfer.files.length){const F=[...e.dataTransfer.files];if(DB.vue==='classes')importerListe(F,'',($('#cl-nom')||{}).value||'');else{DB.vue='import';importerFichiers(F)}}}));
choisirClasseParDefaut();rendre();
