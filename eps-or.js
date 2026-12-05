/* =====================================================================
   eps-or.js — « Partenaire en Or » : base commune (Lycée G. Pompidou)
   Recopié TEL QUEL dans : cycle-tennis-de-table, cycle-badminton,
   tennis-de-table-eleves, badminton-eleves, tennis-de-table-prof, badminton-prof.
   Idée de situation : « Le Partenaire en Or » d'EPS Mania (epsmania.com).
   Ici : niveaux calés sur l'axe GAREEPS « Assurer la continuité du jeu »,
   code écrit pour ces applis (hors ligne, QR, carnets de groupe).

   Principe : défis COOPÉRATIFS. Chaque élève réussit un défi avec un
   partenaire, puis change de partenaire. Niveau réussi = points
   (bronze 1, argent 2, or 3). But : réussir avec le plus de camarades.
   ===================================================================== */
(function(){
'use strict';
if(window.EPSOr)return;

/* Niveaux validés le 05/12/2026 (modifiables dans l'outil prof) */
const PRESETS={
  tt:{nom:'Tennis de table',emo:'🏓',unite:'échanges',niveaux:[
    {nom:'Bronze',pts:1,c:'15 échanges d’affilée en coup droit, en diagonale'},
    {nom:'Argent',pts:2,c:'15 échanges en alternant coup droit et revers'},
    {nom:'Or',pts:3,c:'20 échanges en alternant croiser et longer la ligne'}]},
  bad:{nom:'Badminton',emo:'🏸',unite:'frappes',niveaux:[
    {nom:'Bronze',pts:1,c:'10 frappes d’affilée en dégagés'},
    {nom:'Argent',pts:2,c:'10 frappes en alternant dégagé et amorti'},
    {nom:'Or',pts:3,c:'20 frappes en alternant droite et gauche'}]}
};
const REGLE='3 essais au plus par duo. Après une réussite ou 3 échecs : on change de partenaire.';
/* Couleurs des médailles : jamais le rouge, le jaune ou le vert des niveaux GAREEPS. Texte blanc ≥ 4,5 : 1. */
const COUL=['#9a4a1c','#5b6b7f','#8f6a00'];
const MED=['🥉','🥈','🥇'];
const REJOUER={niveau:'Une seule fois par niveau avec le même partenaire',jamais:'Une seule fois avec le même partenaire',oui:'Rejouer avec le même partenaire : autorisé'};

const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const prenom=n=>{const p=String(n||'').trim().split(/\s+/);return p.find(x=>!(x.length>1&&x===x.toUpperCase()))||p[0]||''};

/* Réglage complet à partir d'un réglage partiel (QR, sauvegarde) : rien d'invalide ne passe */
function reglage(act,o){
  o=o||{};const P=PRESETS[act]||PRESETS.tt,base=P.niveaux;
  const n=Array.isArray(o.n)&&o.n.length?o.n.slice(0,3).map((x,i)=>({
    nom:String((x&&x.nom)||base[i]&&base[i].nom||'N'+(i+1)).slice(0,24),
    pts:Math.max(0,Math.min(20,Math.round((+(x&&x.pts)||0)*10)/10))||(i+1),
    c:String((x&&x.c)!=null?x.c:(base[i]||{}).c||'').slice(0,120)})):clone(base);
  return {n,r:REJOUER[o.r]?o.r:'niveau',rc:o.rc===0?0:1,d:Math.max(0,Math.min(40,+o.d||0)),
    s:Array.isArray(o.s)?o.s.map(Number).filter(x=>x>0&&x<20):[],regle:o.regle!=null?String(o.regle).slice(0,200):REGLE};
}
/* Forme compacte pour le QR du jour */
function compact(R){const o={n:R.n.map(x=>({nom:x.nom,pts:x.pts,c:x.c})),r:R.r,rc:R.rc,s:R.s};if(R.d)o.d=R.d;if(R.regle!==REGLE)o.regle=R.regle;return o}
const ptsDe=(R,k)=>((R.n[k-1]||{}).pts)||0;

/* Partenaires encore possibles pour « nom », niveau k, d'après SA liste de défis */
function possibles(R,nom,liste,mesDefis,k){
  const pris=new Set(mesDefis.filter(x=>R.r==='jamais'||x.k===k).map(x=>norm(x.p)));
  return liste.filter(n=>norm(n)!==norm(nom)&&(R.r==='oui'||!pris.has(norm(n))));
}

/* Fusion de tous les défis reçus (téléphones + saisie du prof) pour UNE séance.
   brut : {nom: [{k,p,ts,id,src}]}.  Réciprocité : A a réussi avec B au niveau k
   ⇒ B aussi. Un même défi noté sur les deux téléphones ne compte qu'une fois
   (on garde, pour chaque duo et chaque niveau, le plus grand des deux nombres). */
function fusion(R,brut,liste){
  const nomCanon={};(liste||[]).forEach(n=>nomCanon[norm(n)]=n);Object.keys(brut||{}).forEach(n=>{if(!nomCanon[norm(n)])nomCanon[norm(n)]=n});
  const C={};// C[a][b][k] = {n, ts:[...]}
  const add=(a,b,k,ts)=>{const x=((C[a]=C[a]||{})[b]=C[a][b]||{})[k]=C[a][b][k]||{n:0,ts:[]};x.n++;x.ts.push(ts||0)};
  Object.entries(brut||{}).forEach(([nom,L])=>(L||[]).forEach(d=>{const a=norm(nom),b=norm(d.p);if(!a||!b||a===b||!(d.k>=1&&d.k<=3))return;if(!nomCanon[b])nomCanon[b]=d.p;add(a,b,d.k,d.ts)}));
  const res={};
  const dir=(a,b,k)=>((C[a]||{})[b]||{})[k]||{n:0,ts:[]};
  const tous=new Set(Object.keys(C));if(R.rc)Object.values(C).forEach(o=>Object.keys(o).forEach(b=>tous.add(b)));
  tous.forEach(a=>{
    const L=[];const bs=new Set(Object.keys(C[a]||{}));if(R.rc)Object.keys(C).forEach(x=>{if((C[x]||{})[a])bs.add(x)});
    bs.forEach(b=>[1,2,3].forEach(k=>{const m=dir(a,b,k),t=R.rc?dir(b,a,k):{n:0,ts:[]};const n=Math.max(m.n,t.n),ts=(m.n>=t.n?m.ts:t.ts).slice().sort((x,y)=>x-y);
      for(let i=0;i<n;i++)L.push({k,p:nomCanon[b]||b,ts:ts[i]||0})}));
    L.sort((x,y)=>x.ts-y.ts);
    res[nomCanon[a]||a]=L;
  });
  return res;
}
/* Bilan d'une liste de défis (déjà fusionnée) : points, nombre, partenaires différents, répartition */
function bilan(R,L,max){
  L=(L||[]).slice();if(max&&L.length>max)L=L.slice(0,max);
  const nv=[0,0,0];L.forEach(d=>nv[d.k-1]++);
  return {pts:Math.round(L.reduce((s,d)=>s+ptsDe(R,d.k),0)*10)/10,nb:L.length,part:new Set(L.map(d=>norm(d.p))).size,nv};
}
const maxDefis=(R,nbEleves)=>R.d||Math.max(1,(nbEleves||1)-1);
const fr=x=>String(Math.round(x*10)/10).replace('.',',');

/* Styles communs (pastilles de niveau, boutons médaille) */
function styles(){
  if(document.getElementById('eps-or-style'))return;
  const s=document.createElement('style');s.id='eps-or-style';
  s.textContent=`
.or-titre{display:flex;align-items:center;gap:10px}.or-logo{flex:none;width:48px;height:48px;padding:0;border:0;background:none;border-radius:22%;overflow:hidden;cursor:pointer;display:inline-block}.or-logo img{width:100%;height:100%;display:block}
.or-med{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 10px;color:#fff;font-weight:800;font-size:15px;white-space:nowrap}
.or-m1{background:${COUL[0]}}.or-m2{background:${COUL[1]}}.or-m3{background:${COUL[2]};box-shadow:inset 0 0 0 2px #e8c04a}
.or-niv{display:grid;gap:10px}
.or-niv button{display:flex;align-items:center;gap:12px;min-height:76px;width:100%;border:0;border-radius:16px;padding:10px 14px;color:#fff;text-align:left;cursor:pointer;font:inherit}
.or-niv button b{display:block;font-size:21px;line-height:1.1}.or-niv button small{display:block;font-size:15px;opacity:.95;line-height:1.25}
.or-niv button i{font-style:normal;font-size:34px;line-height:1}.or-niv button .pt{margin-left:auto;font-weight:900;font-size:20px;white-space:nowrap}
.or-niv button[disabled]{opacity:.45;cursor:not-allowed}
.or-score{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.or-score div{flex:1;min-width:84px;text-align:center;border:1px solid #dde2e8;border-radius:14px;padding:6px 4px;background:#fff}
.or-score b{display:block;font-size:26px;line-height:1.1}.or-score small{font-size:15px;color:#5b6470}
.or-liste{list-style:none;margin:0;padding:0}.or-liste li{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #eef1f4}.or-liste li:last-child{border-bottom:0}
.or-liste .n{min-width:2.4em;color:#5b6470;font-weight:700}.or-liste .x{margin-left:auto}
.or-part{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:56vh;overflow:auto;padding:2px}
.or-part button{min-height:52px;border-radius:12px;border:2px solid #c8cfd8;background:#fff;color:#1c2128;font:inherit;font-weight:700;font-size:17px;cursor:pointer;padding:4px 8px}
.or-part button:active{background:#f3f5f8}
:root[data-theme="dark"] .or-score div,:root[data-theme="dark"] .or-part button{background:#161b22;color:#e6edf3;border-color:#2a313b}
@media print{.or-niv button,.or-med{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
  document.head.appendChild(s);
}
const pastille=(R,k)=>`<span class="or-med or-m${k}">${MED[k-1]} ${esc((R.n[k-1]||{}).nom||'')}</span>`;

window.EPSOr={PRESETS,REGLE,COUL,MED,REJOUER,reglage,compact,ptsDe,possibles,fusion,bilan,maxDefis,styles,pastille,norm,esc,prenom,fr};
})();
