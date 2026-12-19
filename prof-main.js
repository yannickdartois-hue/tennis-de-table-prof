/* prof-main.js — 19/12/2026 : saisie à la main pour un élève sans téléphone (badminton et tennis de table, même fichier).
   L'appli élève s'ouvre DANS l'outil prof (cadre plein écran, même adresse : rien ne sort de la tablette), réglée pour cet
   élève et cette séance comme s'il avait scanné le QR d'inscription. Le prof remplit comme l'élève ; « Terminer et envoyer »
   passe les QR de la séance directement ici, comme s'ils étaient scannés (séance marquée « ✏️ à la main »). */
(function(){
const TT=/tennis/.test(location.pathname),APP=TT?'tennis-de-table':'badminton',URL_E=TT?'../tennis-de-table-eleves/index.html?main=1':'../badminton-eleves/index.html?main=1';
let CADRE=null;
function fermer(){if(CADRE){CADRE.remove();CADRE=null}document.documentElement.style.overflow='';window.EPS_MAIN=null}
/* l'objet du QR d'inscription complet de la classe (parcours, défis…), capté au moment de son encodage */
async function qrClasseObjet(c){let o=null;const enc=TTQR.encoder;TTQR.encoder=async x=>{o=x;return enc(x)};
  try{await qrDemarrage(c,'0000',true,true)}catch(e){}finally{TTQR.encoder=enc}return o}
async function ouvrirMain(k,n){
  const c=Object.keys(DB.classesL||{}).find(x=>norm(x)===k.split('|')[0])||DB.classe,nom=nomAffiche(k),id=k+'|'+n,old=DB.rec&&DB.rec[id];
  if(old&&old.src!=='prof'&&!confirm('Cette séance a déjà été reçue du téléphone. La remplacer par une saisie à la main ?'))return;
  const qc=await qrClasseObjet(c);
  window.EPS_MAIN={app:APP,classe:c,nom,seance:n,eleves:(DB.classesL[c]||{}).eleves||[],qc,
    recevoirTextes:async L=>{const res=[],err=[];
      for(const t of L){try{const q=await TTQR.decoder(t);if(q.t==='P'||q.t==='p')continue;res.push(importerQR(q))}catch(e){err.push(e.message||String(e))}}
      const r=DB.rec&&DB.rec[id];if(r)r.src='prof';
      journal('✏️ '+nom+' · séance '+n+' : saisie à la main'+(res.length?'':' (rien reçu)'),err);sauver();fermer();rendre();
      if(err.length)alert('Saisie reçue avec des erreurs :\n'+err.join('\n'))},
    annuler(){fermer()}};
  CADRE=document.createElement('div');CADRE.className='main-cadre';
  CADRE.innerHTML=`<iframe src="${URL_E}" title="Saisie à la main"></iframe>`;
  document.body.appendChild(CADRE);document.documentElement.style.overflow='hidden'}
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-mainseance]');if(!b)return;ev.preventDefault();ev.stopPropagation();
  const n=+document.getElementById('main-s').value;if(n)ouvrirMain(DB.eleve,n)},true);
/* dans la fiche : « ✏️ Saisir une séance à la main » + choix de la séance */
const _vF=vFiche;
vFiche=function(){const h=_vF(),k=DB.eleve;if(!k)return h;
  const faites=new Set(Object.values(DB.rec||{}).filter(r=>r.k===k).map(r=>+r.seance)),main=new Set(Object.values(DB.rec||{}).filter(r=>r.k===k&&r.src==='prof').map(r=>+r.seance));
  const sel=`<span class="main-choix noprint"><select id="main-s" aria-label="Séance à saisir">${Array.from({length:9},(_,i)=>i+1).map(n=>`<option value="${n}"${n===+DB.seance?' selected':''}>Séance ${n}${main.has(n)?' · ✏️ à la main':faites.has(n)?' · reçue':''}</option>`).join('')}</select><button class="bt mini" type="button" data-mainseance>✏️ Saisir à la main</button></span>`;
  return h.replace('<button class="bt mini" type="button" data-act="imprimer">Imprimer la fiche</button>','<button class="bt mini" type="button" data-act="imprimer">Imprimer la fiche</button>'+sel)};
const st=document.createElement('style');st.textContent=`.main-cadre{position:fixed;inset:0;z-index:9000;background:#fff}.main-cadre iframe{width:100%;height:100%;border:0;display:block}
.main-choix{display:inline-flex;gap:6px;align-items:center;margin-left:auto}.main-choix select{min-height:40px;font-size:16px;border-radius:10px}`;document.head.appendChild(st);
})();
