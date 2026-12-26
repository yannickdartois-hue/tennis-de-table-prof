/* =====================================================================
   tests/circuit.js — test automatique des 3 applis tennis de table
   À lancer avant chaque mise en ligne. Classe fictive, aucune vraie donnée.

   Préparer (une fois) : npm i playwright   (ou playwright déjà installé)
   Servir le dossier qui contient les 3 dépôts côte à côte :
       python3 -m http.server 8810
   Lancer :
       node tennis-de-table-prof/tests/circuit.js
   Sans serveur (aucun port ouvert) : node tennis-de-table-prof/tests/sans-serveur.js tennis-de-table-prof/tests/circuit.js
   Options : BASE=http://localhost:8810  CYCLE=tennis-de-table (ou cycle-tennis-de-table)
   Sortie : une ligne OK / ÉCHEC par vérification, code de sortie 1 si un échec.
   25/12/2026 : parcours GAREEPS 2026 et tournoi ATP (partie 9).
   26/12/2026 : tables de la SCE, à 4 ou à 3, reprise et rattrapage (partie 10).
   ===================================================================== */
'use strict';
const { chromium } = require('playwright');
const BASE=(process.env.BASE||'http://localhost:8810').replace(/\/$/,'');
const CYCLE=process.env.CYCLE||'tennis-de-table';
const PROF=BASE+'/tennis-de-table-prof/',ELEVE=BASE+'/tennis-de-table-eleves/',OUTILS=BASE+'/'+CYCLE+'/outils.html',ECRAN=BASE+'/'+CYCLE+'/';
let echecs=0;
const ok=(nom,cond,detail)=>{console.log((cond?'OK     ':'ÉCHEC  ')+nom+(detail!=null?'  ('+detail+')':''));if(!cond)echecs++};

(async()=>{
  const b=await chromium.launch();const erreurs=[];
  const page=async(ctx,u)=>{const p=await ctx.newPage();p.on('pageerror',e=>erreurs.push(u+' : '+e.message));p.on('dialog',d=>{p._alertes=(p._alertes||[]).concat(d.message());d.accept()});await p.goto(u);await p.waitForTimeout(800);return p};
  const ipad=await b.newContext({viewport:{width:1180,height:820},hasTouch:true});

  /* ---------- 1. Outil prof : import des listes ---------- */
  const P=await page(ipad,PROF);await P.evaluate(()=>localStorage.clear());await P.reload();await P.waitForTimeout(600);
  const imp=async(nom,octets)=>P.evaluate(async([n,b])=>{const f=new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],n,{type:'text/csv'});await importerListe([f],'','');return DB.classesL},[nom,Buffer.from(octets).toString('base64')]);
  let C=await imp('utf8.csv',Buffer.from('Nom;Prénom;Classe\nÉLOI;Zoé;1T1\nMARTIN;Léa;1T1\nBERNARD;Hugo;1T1\nPETIT;Inès;1T1\nDUBOIS;Tom;1T1\nMOREAU;Sarah;1T1\n','utf8'));
  ok('CSV UTF-8 point-virgule',C['1T1']&&C['1T1'].eleves.length===6,C['1T1']&&C['1T1'].eleves.join(', '));
  C=await imp('win.csv',Buffer.from('Nom,Prénom,Classe\nÉLOI,Zoé,1T2\n','latin1'));
  ok('CSV Windows virgule',C['1T2']&&C['1T2'].eleves[0]==='Zoé ÉLOI',C['1T2']&&C['1T2'].eleves[0]);
  ok('Tri par nom',C['1T1'].eleves[0]==='Hugo BERNARD',C['1T1'].eleves[0]);
  ok('Particules',await P.evaluate(()=>decouperNom('de VILLIERS Paul')==='Paul de VILLIERS'&&decouperNom('van der BERG Anna')==='Anna van der BERG'));

  /* ---------- 2. Deux tablettes, deux scores pour la même poule ---------- */
  const alt=await P.evaluate(()=>{const J=['Léa MARTIN','Hugo BERNARD','Inès PETIT'];const mk=s=>({num:1,fmt:'2',joueurs:J,matchs:[{a:0,b:1,arb:2,m:s},{a:0,b:2,arb:1,m:[[11,5],[11,6]]},{a:1,b:2,arb:0,m:[[11,4],[11,3]]}]});
    ajouterPoule('1T1',2,mk([[11,3],[11,4]]),100);ajouterPoule('1T1',2,mk([[3,11],[4,11]]),200);return Object.values(DB.poulesAlt||{})[0]});
  ok('Conflit de scores signalé',alt&&alt.length===2);

  /* ---------- 3. Tournoi joué sans tablettes (page outils du cycle) ---------- */
  const O=await page(ipad,OUTILS);
  ok('Le cycle propose les classes de l’outil prof',await O.evaluate(()=>Object.keys(rosterAll()).includes('1T1')));
  await O.evaluate(()=>{tView('md')});await O.waitForTimeout(300);
  await O.evaluate(()=>{document.getElementById('tg-n').value='Léa\nHugo\nInès\nTom\nSarah\nZoé';document.getElementById('tg-k').value='1T1';document.getElementById('tg-s').value='Séance 3';document.getElementById('tg-c').value=2;tStart();
    const t=tCurT(),r=tCurR(t);r.tables.forEach((tb,ti)=>mdPairs(tb.length).forEach((p,pi)=>{r.sc[mdKey(ti,p)]=[7,3+pi]}));tsSave(t)});
  await P.reload();await P.waitForTimeout(600);
  await P.evaluate(()=>[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes('Importer')).click());await P.waitForTimeout(300);
  ok('Tournoi du cycle listé dans l’outil prof',await P.$('[data-act=cyimp]')!=null);
  await P.click('[data-act=cyimp]');await P.waitForTimeout(300);
  const pc=await P.evaluate(()=>Object.values(DB.poules).filter(p=>p.seance===3).map(p=>p.joueurs.join('/')));
  ok('Tournoi importé en poules, prénoms complétés',pc.length===2&&pc[0].includes('Léa MARTIN'),pc.join(' | '));

  /* ---------- 4. Note : saisie rapide ---------- */
  await P.evaluate(()=>{DB.classe='1T1';sauver();[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes('Note')).click()});await P.waitForTimeout(300);
  await P.click('[data-act=saisierapide]');await P.waitForTimeout(150);
  for(let i=0;i<4;i++)await P.locator('.sr-c').nth(i).locator('[data-sr=deg][data-d="2"]').click();
  await P.click('[data-sr=fermer]');await P.waitForTimeout(150);
  const n1=await P.evaluate(()=>{const k=eleves()[0],e=cfgNote().el[k]||{};return [e.tech,e.tact,e.afl2,e.afl3]});
  ok('Saisie rapide : 4 touches = 4 critères notés',n1.every(v=>v!=null),n1.join(' / '));

  /* ---------- 5. Exports ---------- */
  for(const v of ['bilan','tournoi','seances']){
    await P.evaluate(()=>[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes('Exporter')).click());await P.waitForTimeout(200);
    const dl=await Promise.all([P.waitForEvent('download',{timeout:5000}).catch(()=>null),P.click(`[data-act=csv][data-v=${v}]`).catch(()=>null)]);
    ok('Export CSV '+v,!!dl[0]);
  }

  /* ---------- 6. Appli élève : code et anti-essais ---------- */
  const tab=await b.newContext({viewport:{width:1280,height:800},hasTouch:true});
  const E=await page(tab,ELEVE);await E.evaluate(()=>{localStorage.clear();localStorage.setItem('tennis-de-table-eleves:decouverte','1')});await E.reload();   /* 10/12/2026 : découverte guidée (eps-cours.js) déjà vue */await E.waitForTimeout(600);
  const r=await E.evaluate(async()=>{ROOT.classes['1T1']={classe:'1T1',eleves:['Léa MARTIN','Hugo BERNARD'],lien:'',k:''};await nouveauGroupe('1T1','2468');const id=ACTIF;await verrouiller();
    const msg=[];for(let i=0;i<6;i++){try{await ouvrir(id,'0000')}catch(e){msg.push(e.message)}}
    let bloque='';try{await ouvrir(id,'2468')}catch(e){bloque=e.message}
    ROOT.groupes[id].essais.t=0;let ouvert=false;try{await ouvrir(id,'2468');ouvert=!!S}catch(e){}
    return {msg,bloque,ouvert,reste:!!ROOT.groupes[id].essais}});
  ok('Code faux compté',/4 essais/.test(r.msg[0]),r.msg[0]);
  ok('Attente après 5 erreurs',/attendez/.test(r.msg[4])&&/Trop d’essais/.test(r.bloque),r.msg[4]);
  ok('Bon code accepté après l’attente, compteur remis à zéro',r.ouvert&&!r.reste);

  /* ---------- 7. Hors ligne ---------- */
  for(const [nom,ctx,u] of [['outil prof',ipad,PROF],['appli élève',tab,ELEVE],['cycle',ipad,ECRAN]]){
    const p=await page(ctx,u);await p.evaluate(async()=>{if(navigator.serviceWorker)await navigator.serviceWorker.ready});await p.reload();await p.waitForTimeout(1500);
    await ctx.setOffline(true);let bon=false;try{await p.reload();await p.waitForTimeout(800);bon=(await p.evaluate(()=>document.body.innerText.length))>100 /* 04/12/2026 : accueil élève allégé (≈150 caractères) */}catch(e){}
    await ctx.setOffline(false);ok('Hors ligne : '+nom,bon);await p.close();
  }

  /* ---------- 8. Affichage : rien ne déborde, cibles tactiles ---------- */
  for(const [nom,vw] of [['téléphone',{width:390,height:844}],['iPad paysage',{width:1180,height:820}],['Galaxy Tab',{width:1280,height:800}]]){
    const ctx=await b.newContext({viewport:vw,hasTouch:true});
    for(const u of [PROF,ELEVE,ECRAN]){const p=await page(ctx,u);const d=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);ok('Pas de débordement ('+nom+') '+u.replace(BASE,''),d<=1,d+' px');await p.close()}
    await ctx.close();
  }
  const Pd=await page(ipad,PROF);await Pd.click('[data-act=demo]').catch(()=>{});await Pd.waitForTimeout(500);
  let petit=0;for(const t of ['Appel','Tournoi','Élèves','Note']){await Pd.evaluate(t=>[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes(t)).click(),t);await Pd.waitForTimeout(200);
    petit+=await Pd.evaluate(()=>[...document.querySelectorAll('main button, main select')].filter(e=>{const R=e.getBoundingClientRect();return R.width&&R.height<43.5}).length)}
  ok('Cibles tactiles ≥ 44 px (outil prof)',petit===0,petit+' trop petites');

  /* ---------- 9. Parcours GAREEPS 2026 et tournoi ATP (25/12/2026), 32 élèves ---------- */
  const gp=await b.newContext({viewport:{width:1180,height:820},hasTouch:true}),G=await page(gp,PROF);
  ok('Tablette neuve : « Mode borne » dans Classes',await G.$('[data-act=atpborne]')!=null);
  await G.evaluate(async()=>{const L=Array.from({length:32},(_,i)=>'NOM'+(i>25?'Z':'')+String.fromCharCode(65+i%26)+' '+['Léa','Tom','Marie-Charlotte','Max'][i%4]);await importerListe([],L.join('\n'),'1G1');
    const c=DB.classesL['1G1'];c.pa='g26';c.pp=[15,25,40];const E=c.eleves;DB.atp={};let g=5;const r=n=>{g=(g*16807)%2147483647;return g%n};
    for(let s=1;s<=8;s++)for(let i=0;i<24;i++){const a=E[r(32)],b=E[r(32)];if(a!==b)DB.atp['x'+s+'-'+i]={id:'x'+s+'-'+i,classe:'1G1',seance:s,a,b,sa:11,sb:r(10),ts:s*1000+i,src:'qr'}}
    [[1,1],[2,4],[3,8]].forEach(([n,s])=>{for(let t=0;t<8;t++){const J=E.slice(t*4,t*4+4),bal=()=>Array.from({length:12},(_,i)=>{const w='ab'[r(2)];return w+(w==='aabb'[i%4]?'RRAKT---':'AKTAKT--')[r(8)]}).join('');G6P.depuisFichier({classe:'1G1',seance:s,sce:n,table:String(t+1),joueurs:J,exportedAt:new Date().toISOString(),matchs:G26.rot.map(()=>({srv:'a',b:bal()})),obs:{},bilans:{0:['R','A'],1:['T'],2:['K','T','R']}})}});sauver();rendre()});
  const qr=(s,complet)=>G.evaluate(async([s,complet])=>{EPSCode.choisirSeance('ttp','1G1',String(s));let t='';const e0=TTQR.encoder;TTQR.encoder=async x=>t=await e0(x);try{await qrDemarrage('1G1',undefined,true,complet)}finally{TTQR.encoder=e0}return t},[s,complet]);
  const inscr=await qr(9,true),jour=await qr(9,false),dep=await G.evaluate(()=>{const K=ATPP.classement('1G1',9),h=G6P.histoire('1G1');return {p:Object.fromEntries(Object.entries(K.depart).filter(x=>x[1])),h}});
  ok('QR du cours lisible en séance 9 (moins de 850 caractères)',jour.length<850,jour.length+' ; inscription '+inscr.length);
  const gt=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),T=await page(gt,ELEVE);
  const recu=await T.evaluate(async([i,j])=>{localStorage.setItem('tennis-de-table-eleves:decouverte','1');const oi=await TTQR.decoder(i);recevoirClasse(oi);await new Promise(r=>setTimeout(r,400));fermer();await nouveauGroupe('1G1','2468');S.eleves=S.cfg.eleves.slice(0,2).map(nom=>({id:uid(),nom}));
    recevoirClasse(await TTQR.decoder(j));await new Promise(r=>setTimeout(r,200));S.seance=9;rendre();return {atp:S.cfg.atp,h:S.cfg.h}},[inscr,jour]);
  const egal=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
  ok('Téléphone : classement de départ de la séance du QR',recu.atp&&recu.atp.s===9&&egal(recu.atp.p,dep.p));ok('Téléphone : polygones et priorités',JSON.stringify(Object.keys(dep.h).sort().map(n=>[dep.h[n].s,dep.h[n].p,dep.h[n].ch]))===JSON.stringify(Object.keys(dep.h).sort().map(n=>[recu.h[n].s,recu.h[n].p,recu.h[n].ch])));
  // à points égaux : même rang (tableau du prof, liste du téléphone) et même note ATP ; le gain annoncé est celui des rangs écrits ; 1re séance : aucun rang
  const rgp=await G.evaluate(()=>{const c='1G1',v0=DB.vue,s0=DB.seance;DB.vue='atp';DB.seance=9;rendre();const K=ATPP.classement(c,9),L=K.noms,v=n=>K.total[n]||0;
    const lus=Object.fromEntries([...document.querySelector('#main table.cl').querySelectorAll('tbody tr')].map(r=>[r.cells[1].innerText.trim(),+r.cells[0].innerText])),N={};L.forEach(n=>N[n]=ATPP.comptes(c).some(m=>m.a===n||m.b===n)?G6N.afl1(c,cleEleve(c,n),n,K).atp:null);
    let eg=0,mal=0,notes=0;L.forEach(n=>{if(lus[n]!==1+L.filter(x=>v(x)>v(n)).length)mal++;L.forEach(x=>{if(x<n&&v(x)===v(n)){eg++;if(N[x]!=null&&N[n]!=null&&N[x]!==N[n])notes++}})});DB.vue=v0;DB.seance=s0;rendre();return {eg,mal,notes}});
  const rgt=await T.evaluate(()=>{S.tab='atp';rendre();const opt=()=>[...document.querySelector('#atp-a').options].slice(1),L=S.cfg.eleves,p=n=>+(S.cfg.atp.p[n]||0),rg={};let mal=0,faux=0;
    opt().forEach(o=>{rg[o.value]=+(o.textContent.match(/^(\d+)\. /)||[])[1];if(rg[o.value]!==1+L.filter(x=>p(x)>p(o.value)).length)mal++});
    const met=(s,x)=>{const e=document.querySelector(s);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}))};
    for(let i=0;i<32;i++){const a=L[i],b=L[(i*7+3)%32];if(a===b)continue;met('#atp-b','');met('#atp-a',a);met('#atp-b',b);const g=[...document.querySelector('#atp-gain').innerText.matchAll(/gagne : \+([\d,]+)/g)].map(x=>+x[1].replace(',','.'));if(g[0]!==G26.atpGain(rg[a],rg[b])||g[1]!==G26.atpGain(rg[b],rg[a]))faux++}
    met('#atp-a','');met('#atp-b','');const av=S.cfg.atp;S.cfg.atp={s:9,p:{}};rendre();const vide=opt().every(o=>!/\d/.test(o.textContent));S.cfg.atp=av;rendre();return {mal,faux,vide}});
  await T.waitForTimeout(450);await T.evaluate(()=>fermer()); // fenêtre « nouveaux avatars débloqués » ouverte par l'onglet ATP
  ok('ATP : à points égaux, même rang et même note',rgp.eg>0&&!rgp.mal&&!rgp.notes&&!rgt.mal,rgp.eg+' paires à égalité ; '+(rgp.mal+rgt.mal)+' rang faux, '+rgp.notes+' note différente');
  ok('ATP : le gain annoncé suit les rangs affichés ; aucun rang en 1re séance',!rgt.faux&&rgt.vide,rgt.faux+' écart');
  // polygone recompté ici balle par balle : bonus sur les points gagnés, « Rapide » sur les points gagnés à son service (le service change toutes les 2 balles)
  const poly=await G.evaluate(()=>{const H=G6P.histoire('1G1'),att={},prof={};Object.values(DB.sce).filter(t=>t.classe==='1G1').forEach(t=>t.joueurs.forEach((n,p)=>{const v={R:0,A:0,K:0,T:0};let pts=0,ps=0;
    t.m.forEach((m,mi)=>{const c=G26.rot[mi][0]===p?'a':G26.rot[mi][1]===p?'b':'';for(let i=0;c&&i<12;i++){if(m.b[2*i]!==c)continue;pts++;if('aabb'[i%4]===c)ps++;if(m.b[2*i+1] in v)v[m.b[2*i+1]]++}});
    att[n+'|'+t.sce]=['R','A','K','T'].map(k=>{const d=k==='R'?ps:pts;return d?Math.round(100*v[k]/d):0}).join('/');prof[n+'|'+t.sce]=G26.pct(H[n].s[t.sce],H[n].p[t.sce],H[n].sv[t.sce]).join('/')}));return {att,prof}});
  const telp=await T.evaluate(()=>{const o={};Object.entries(S.cfg.h).forEach(([n,h])=>Object.keys(h.s).forEach(k=>o[n+'|'+k]=G26.pct(h.s[k],h.p[k],(h.sv||{})[k]).join('/')));return o});
  const cles=Object.keys(poly.att),ecart=o=>cles.filter(k=>o[k]!==poly.att[k]).length;
  ok('Polygone : « Rapide » compté sur les points gagnés à son service',cles.length===96&&!ecart(poly.prof),ecart(poly.prof)+' écart sur '+cles.length);ok('Téléphone : même polygone que l’outil prof',!ecart(telp),ecart(telp)+' écart');
  // note « polygone progression » recomptée ici : part des points gagnés avec les priorités choisies après la SCE 1, de la SCE 1 à la SCE 3
  const pg=await G.evaluate(()=>{const R={},part=(L,ch)=>L.length?Math.round(100*L.filter(x=>ch.includes(x)).length/L.length):0;
    Object.values(DB.sce).filter(t=>t.classe==='1G1'&&t.sce!==2).forEach(t=>t.joueurs.forEach((n,p)=>{const o=R[n]||(R[n]={}),L=o[t.sce]=[];if(t.sce===1)o.ch=((t.bil||{})[p]||[]).join('')||'RAKT';
      t.m.forEach((m,mi)=>{const c=G26.rot[mi][0]===p?'a':G26.rot[mi][1]===p?'b':'';for(let i=0;c&&i<12;i++)if(m.b[2*i]===c)L.push(m.b[2*i+1])})}));
    const N=Object.keys(R),v=N.map(n=>{const o=R[n],a=part(o[1],o.ch),b=part(o[3],o.ch);return b>=75?2:Math.min(4,Math.max(0,Math.floor((b-a)/10)))/2}),lu=N.map(n=>G6N.afl1('1G1',cleEleve('1G1',n),n,null).prog);
    return {n:N.length,ecart:v.filter((x,i)=>x!==lu[i]).length,notes:[0,.5,1,1.5,2].map(x=>v.filter(y=>y===x).length).join('/')}});
  ok('Note « progression » : +0,5 par tranche de 10 % sur ses priorités',pg.n===32&&!pg.ecart,pg.ecart+' écart sur '+pg.n+' (0 / 0,5 / 1 / 1,5 / 2 : '+pg.notes+')');
  const env=await T.evaluate(()=>{S.tab='envoi';rendre();return document.querySelector('#main').innerText});ok('Envoyer : pas d’« axes de travail » en GAREEPS 2026',!/axes de travail|rien de coché/.test(env));
  const stom=async(k,at,v)=>{await T.evaluate(([k,at])=>{S.tab='stom';S.g6s={};S.g6s[elv().id]={k,at};rendre()},[k,at]);await T.click('[data-g6=ess][data-i="0"]');await T.keyboard.type(v,{delay:40});await T.evaluate(()=>document.activeElement.blur());await T.waitForTimeout(150);
    const lu=()=>T.evaluate(([k,at])=>S.d[elv().id][9].g26.stom.find(y=>y.k===k&&y.at===at).ok,[k,at]),a=await lu();await T.click('[data-act=g6nv][data-v="2"]');await T.waitForTimeout(120);return a+'/'+await lu()};
  const s1=await stom('T',3,'12'),s2=await stom('R',1,'13');ok('STOM : 12 raté au « moins de 8 » ; niveau 2 pas validé par le niveau 1',s1==='0/0'&&s2==='1/1',s1+' ; '+s2);
  const pend=await G.evaluate(()=>{const E=DB.classesL['1G1'].eleves,av=JSON.stringify(ATPP.pourQR('1G1',9)),t=Math.round(Date.now()/1000),id=d=>((t-d)*1000).toString(36)+'abcd';
    const m=(d,sb,x)=>ATPP.depuisQR({c:'1G1',s:9,m:[[id(d)+x,E[0],E[1],'',11,sb,t,'','']]});m(240,7,'');const un=ATPP.classement('1G1',9).total[E[0]];m(236,8,'');const deux=ATPP.classement('1G1',9).total[E[0]];
    DB.atp[id(240)].x=1;m(240,7,'');return {fixe:av===JSON.stringify(ATPP.pourQR('1G1',9)),double:un===deux,garde:DB.atp[id(240)].x===1}});
  ok('QR rescanné en plein tournoi : même classement de départ',pend.fixe);ok('Match saisi sur deux téléphones : compté une fois',pend.double);ok('Match supprimé : le reste quand il revient',pend.garde);
  await G.evaluate(()=>{DB.vue='atp';DB.seance=9;sauver();rendre()});await G.click('#main [data-act=atpborne]');await G.waitForTimeout(700);
  const bo=await G.evaluate(()=>{const c=document.getElementById('borne-cam').getBoundingClientRect(),t=document.querySelector('.ar-tb').getBoundingClientRect();let n=0,mal=0;document.querySelectorAll('.ar-row:not(.h)').forEach(r=>{n++;const b=r.getBoundingClientRect(),q=r.querySelector('.nm').getBoundingClientRect(),o=r.querySelector('.no').getBoundingClientRect();
    if(o.right>q.right+1||b.bottom>t.bottom+1||(b.left<c.right-1&&b.right>c.left+1&&b.bottom>c.top+1&&b.top<c.bottom-1))mal++});return n+' lignes, '+mal+' coupées ou cachées'});ok('Borne iPad, 32 élèves : tout est visible',bo==='32 lignes, 0 coupées ou cachées',bo);
  await G.click('#atp-plein [data-act=atpgrand]');const cle=await G.evaluate(()=>DB.classesL['1G1'].cc);await G.evaluate(()=>{importerListe([],'ZIDANI Nora','1G1')});await G.waitForSelector('button[data-v="ajout"]');await G.click('button[data-v="ajout"]');await G.waitForTimeout(300);
  ok('Élève ajouté : parcours, paliers et clé de la classe gardés',await G.evaluate(k=>{const c=DB.classesL['1G1'];return c.eleves.length===33&&c.pa==='g26'&&c.pp.join()==='15,25,40'&&c.cc===k},cle));
  const j2=await qr(9,false);ok('Liste changée : le téléphone demande le QR d’inscription',await T.evaluate(async t=>{recevoirClasse(await TTQR.decoder(t));return !!S.cfg.lc&&S.cfg.pa==='g26'},j2));

  /* ---------- 10. Tables de la SCE (26/12/2026) : 35 élèves, 1 absent, 1 inapte ; table de 3, reprise, rattrapage, une seule SCE ---------- */
  await G.evaluate(async()=>{await importerListe([],Array.from({length:35},(_,i)=>'MART'+String.fromCharCode(65+i%26)+(i>25?'X':'')+' '+['Ana','Bob','Cléo'][i%3]).join('\n'),'1G2');const L=DB.classesL['1G2'];L.pa='g26';DB.classe='1G2';DB.seance=1;
    [[3,'a'],[17,'i']].forEach(([i,s])=>apModifier('1G2','1',cleEleve('1G2',L.eleves[i]),e=>{e.s=s;return e}));DB.vue='appel';sauver();rendre()});
  const cap=await G.evaluate(()=>([...document.querySelectorAll('#main section')].find(x=>/SCE aujourd/.test(x.innerText))||{innerText:''}).innerText.replace(/\s+/g,' '));ok('Appel : « 33 joueurs présents : 6 tables de 4 et 3 tables de 3 »',/33 joueurs présents : 6 tables de 4 et 3 tables de 3/.test(cap),cap);
  await G.click('[data-ts=voir]');const fort=await G.evaluate(()=>[...document.querySelectorAll('[data-ts=niv]')].slice(-4).map(x=>x.dataset.v));for(const n of fort)await G.click(`[data-ts=niv][data-v="${n}"]`);await G.click('[data-ts=composer]');await G.waitForTimeout(150);
  const cpo=await G.evaluate(()=>TSCE.pourQR('1G2',1)),E2=await G.evaluate(()=>DB.classesL['1G2'].eleves),kd=Object.keys(cpo.d)[0];
  ok('Tables composées : chacun a la sienne, l’inapte marque à 3, les forts en tête',cpo.t.map(J=>J.length).sort().join('')==='333444444'&&new Set(cpo.t.flat()).size===33&&!cpo.t.flat().includes(E2[3])&&cpo.d[kd]===E2[17]&&cpo.t[kd].length===3&&fort.every(n=>cpo.t.findIndex(J=>J.includes(n))<=2),cpo.t.map(J=>J.length).join());
  const petitT=await G.evaluate(()=>[...document.querySelectorAll('#main [data-ts]')].filter(b=>{const r=b.getBoundingClientRect();return r.height&&r.height<44&&!b.classList.contains('lien')}).length);ok('Tables : cibles tactiles ≥ 44 px',petitT===0,petitT+' trop petites');
  await G.click('[data-ts=plein]');await G.waitForTimeout(200);const pln=await G.evaluate(()=>{const g=document.querySelector('#ts-plein .tp-g');return {n:g.children.length,deb:g.scrollHeight-g.clientHeight,f:parseInt(getComputedStyle(g).getPropertyValue('--f')),coupe:[...g.querySelectorAll('span')].filter(e=>e.scrollWidth>e.clientWidth+1).length}});ok('Affichage en grand : 9 tables visibles, aucun nom coupé',pln.n===9&&pln.deb<=1&&!pln.coupe&&pln.f>=20,JSON.stringify(pln));await G.click('[data-ts=fermer]');
  const qr2=(s,complet)=>G.evaluate(async([s,complet])=>{EPSCode.choisirSeance('ttp','1G2',String(s));let t='';const e0=TTQR.encoder;TTQR.encoder=async x=>t=await e0(x);try{await qrDemarrage('1G2',undefined,true,complet)}finally{TTQR.encoder=e0}return t},[s,complet]);
  const k3=cpo.t.findIndex((J,i)=>J.length===3&&!cpo.d[i]),J3=E2.filter(n=>cpo.t[k3].includes(n)),gu=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),U=await page(gu,ELEVE);
  const recu2=async(s,complet)=>U.evaluate(async([t,s])=>{recevoirClasse(await TTQR.decoder(t));await new Promise(r=>setTimeout(r,200));S.seance=s;S.tab='sce';rendre()},[await qr2(s,complet),s]);
  await U.evaluate(async([i,n])=>{localStorage.setItem('tennis-de-table-eleves:decouverte','1');recevoirClasse(await TTQR.decoder(i));await new Promise(r=>setTimeout(r,400));fermer();await nouveauGroupe('1G2','2468');S.eleves=[{id:uid(),nom:n}]},[await qr2(1,true),J3[1]]);await recu2(1,false);
  const vt=await U.evaluate(()=>({t:document.querySelector('#main').innerText.replace(/\s+/g,' '),n:document.querySelectorAll('[data-act=g6tbl]').length}));ok('Téléphone : trouve sa table tout seul',vt.n===1&&vt.t.includes('Table '+(k3+1)+' ')&&J3.every(n=>vt.t.includes(n))); // J3 : ordre de la liste, celui du téléphone
  // SCE à 3 jouée au doigt : 2 matchs, puis la suite au cours suivant ; chaque balle est recomptée ici
  await U.click('[data-act=g6tbl]');const cb={0:[0,0,0,0,0,0],1:[0,0,0,0,0,0],2:[0,0,0,0,0,0]};let gx=11;const rx=n=>{gx=(gx*16807)%2147483647;return gx%n};
  const jouerSCE=async mi=>{const [ia,ib]=[[0,1],[1,2],[2,0]][mi];await U.click('[data-act=g6go][data-v=a]');for(let i=0;i<12;i++){const w='ab'[rx(2)],srv='aabb'[i%4],B=(srv===w?'RAKT-':'AKT-'),z=B[rx(B.length)],c=cb[w==='a'?ia:ib];await U.click(`#g6m [data-act=g6pt][data-v=${w}]`);await U.click(`#g6m [data-act=g6bonus][data-v="${z}"]`);c[4]++;if(srv===w)c[5]++;const q='RAKT'.indexOf(z);if(q>=0)c[q]++}
    if(await U.$('#g6m [data-act=g6dec]'))await U.click('#g6m [data-act=g6dec][data-v=b]');await U.click('#g6m [data-act=g6mfin]');await U.click('[data-act=g6suivant]');await U.waitForTimeout(80)};
  const envoyer=async s=>{for(const t of await U.evaluate(async s=>(await G26V.qrs(s)).map(x=>x.txt),s))await G.evaluate(async t=>{importerQR(await TTQR.decoder(t));sauver()},t)};
  const reg=await U.evaluate(()=>document.querySelector('#main').innerText);ok('Table de 3 : un observateur pour deux, le gagnant annonce',/→ les deux/.test(reg)&&/le gagnant du point annonce son bonus/.test(reg));
  await jouerSCE(0);await jouerSCE(1);await envoyer(1);const pf=await G.evaluate(()=>{DB.vue='g26';rendre();return document.querySelector('#main').innerText.replace(/\s+/g,' ')});ok('SCE pas finie : signalée au professeur',/SCE pas finie : n°1, table \d+ \([^)]+\), 2 matchs sur 3/.test(pf));
  await recu2(2,false);const rp=await U.evaluate(()=>document.querySelector('#main').innerText.replace(/\s+/g,' '));await U.click('[data-act=g6reprendre]');await U.waitForTimeout(80);await jouerSCE(2);await envoyer(2);
  const fin3=await G.evaluate(J=>{const H=G6P.histoire('1G2'),T=G6P.tablesClasse('1G2');return {n:T.length,v:J.map(n=>H[n].s[1].concat(H[n].p[1],H[n].sv[1]).join())}},J3);ok('SCE reprise au cours suivant : une seule table, bonus et points justes',/Une SCE n’est pas finie/.test(rp)&&fin3.n===1&&fin3.v.every((x,i)=>x===cb[i].join()),fin3.v.join(' | '));
  // rattrapage de l'absent avec deux volontaires de cette table : leur premier résultat reste, l'absent est noté sur une seule SCE
  await recu2(3,false);await U.evaluate(L=>{S.eleves=[{id:uid(),nom:L[0]}];delete S.g26t[3];rendre();document.querySelector('#g6sce [data-v="1"]').click();document.querySelector('#g6tb').value='9';L.forEach((n,i)=>document.querySelector('#g6j'+i).value=n);document.querySelector('#g6j3').value='';document.querySelector('[data-act=g6creer]').click()},[E2[3],J3[0],J3[1]]);
  const vol=await U.evaluate(()=>(S.g26t[3].vol||[]).join());for(let i=0;i<3;i++)await jouerSCE(i);const rv=await U.evaluate(()=>(document.querySelector('#main').innerText.match(/ton premier résultat reste/g)||[]).length);await envoyer(3);
  const rat=await G.evaluate(([J,a])=>{const H=G6P.histoire('1G2'),A=G6N.afl1('1G2',cleEleve('1G2',a),a,null),W={pn:3,pp:2};return {v:J.map(n=>H[n].s[1].concat(H[n].p[1],H[n].sv[1]).join()),abs:!!(H[a]&&H[a].s[1]),prog:A.prog,poly:A.poly,att:Math.round(4*(W.pn+W.pp)*Math.min(1,A.part/75))/4}},[J3,E2[3]]);
  ok('Rattrapage : les volontaires gardent leur premier résultat',vol==='1,2'&&rv===2&&rat.v.join('|')===fin3.v.join('|')&&rat.abs);ok('Une seule SCE : polygone noté sur le niveau seul, sur 5',rat.prog===null&&rat.poly===rat.att,rat.poly+' attendu '+rat.att);

  ok('Aucune erreur JavaScript',!erreurs.length,erreurs.slice(0,3).join(' · '));
  await b.close();
  console.log(echecs?`\n${echecs} échec(s).`:'\nTout est bon.');process.exit(echecs?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
