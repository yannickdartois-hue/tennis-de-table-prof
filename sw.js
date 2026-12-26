/* Hors ligne : l'outil est gardé sur l'iPad après la 1re ouverture avec internet.
   Après une modification, augmenter VERSION (ex. ttp-v3 → ttp-v3). */
const VERSION='tennis-de-table-prof-v1.77';
// Toutes les applis partagent le même stockage (même adresse github.io) : on n'efface QUE les anciennes versions de CETTE appli.
const MES_CACHES=/^(?:tennis\-de\-table\-prof\-v|ttp\-v)\d+(?:\.\d+)?$/;

// Wi-Fi faible au gymnase : si le réseau ne répond pas en 3 s, on ouvre la copie gardée sur l'appareil.
const sous3s=p=>{p.catch(()=>{});return Promise.race([p,new Promise((_,non)=>setTimeout(()=>non(new Error('réseau lent')),3000))])};
const FICHIERS=['./','eps-code.js','eps-lecteur.js','eps-cours.js','eps-maj.js','eps-demo.js','eps-or.js','img/partenaire-or.webp','prof-or.js','eps-coffre.js','eps-garde.js','eps-avatars.js','img/avatars/prof.webp','img/avatars/tableau.webp','index.html','aide.js','eps-aide.js','eps-charte-v1.css','prof.js','prof-main.js','prof-gareeps26.js','prof-atp.js','prof-tables.js','avatars-g26.js','donnees-g26.js','prof-oubli.js','prof-plus.js','prof-note-g26.js','prof-demo.js','prof-demo-g26.js','prof-poules.js','prof-cycle.js','prof-saisie.js','donnees.js','logique.js','scan.js','jsqr.js','jszip.js','xlsx.js','qrcode.js','manifest.webmanifest',
  'icon-32.png','icon-180.png','icon-192.png','icon-512.png','polices/archivo.woff2','polices/atkinson-400.woff2','polices/atkinson-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FICHIERS.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>MES_CACHES.test(k)&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // cache:'no-cache' : le navigateur revérifie chaque fichier auprès de GitHub (réponse 304 légère si rien n'a changé),
  // sinon il resservait jusqu'à 10 min l'ancienne version de son cache HTTP après une mise à jour.
  const net=fetch(e.request,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c));return r});
  e.respondWith(sous3s(net).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||net)));
});
