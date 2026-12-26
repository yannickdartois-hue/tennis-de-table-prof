/* =====================================================================
   donnees-g26.js — Parcours « GAREEPS 2026 » (SCE / SRP / STOM)
   D'après les fiches d'Arnaud Boissière (GAREEPS, version « cycle terminal »),
   avec les ajustements décidés le 12/11/2026 :
   - 4e branche « Tactique » au polygone (4 intentions = 4 branches = 4 SRP = 4 STOM) ;
   - « PAN ! » obligatoire pour le bonus KO, en SCE comme en SRP 3 ;
   - score parlant des SRP lu match par match, tranches sans chevauchement ;
   - paliers du polygone provisoires (réglables par le professeur) ;
   - atelier 3 de la STOM tactique renommé « le stratège ».
   Fichier IDENTIQUE dans tennis-de-table-eleves et tennis-de-table-prof.
   ===================================================================== */
const G26={
  // Les 4 branches du polygone = les 4 bonus = les 4 intentions
  br:[
    {k:'R',n:'Rapide',ic:'⚡',col:'#2563EB',srp:1,
     def:'2 frappes ou moins après son service',
     int:'Servir avec intention',sf:'Servir de façon régulière, plus fort, où je veux, avec effets (lifté ou coupé).',
     ip:['Poser des problèmes dès la mise en jeu.','Obtenir une balle d’attaque sur un retour timide.']},
    {k:'A',n:'Architecte',ic:'📐',col:'#16A34A',srp:2,
     def:'sans toucher la zone centrale adverse',
     int:'Proposer des trajectoires variées',sf:'Jouer hors du centre de la demi-table adverse, fixer le point faible, jouer un coup de plus que l’adversaire.',
     ip:['Obliger l’adversaire à s’adapter à des trajectoires différentes.','Le fatiguer.']},
    {k:'K',n:'KO',ic:'💥',col:'#DC2626',srp:3,
     def:'après avoir crié « PAN ! »',
     int:'Rompre l’échange au bon moment',sf:'Repérer une balle d’attaque favorable et frapper plus tôt ou plus fort pour rompre volontairement l’échange.',
     ip:['Marquer vite et économiser ses forces.','Obliger l’adversaire à ne pas donner de balle facile (le démotiver).']},
    {k:'T',n:'Tactique',ic:'🎯',col:'#7C3AED',srp:4,
     def:'avec son projet de jeu',
     int:'Identifier les caractéristiques adverses',sf:'Décrypter le jeu adverse pour mieux le contrer et appuyer là où cela le gêne.',
     ip:['Jouer là où ça gêne l’adversaire.','Ne plus perdre contre le même style de joueur.']}
  ],
  // Paliers du polygone (total sur les 2 matchs de la SCE) : 0-1 / 2-3 / 4-5 / 6 et +. Réglables par le prof (QR de classe).
  paliers:[2,4,6],  // ancien réglage (nombre de bonus), gardé pour les téléphones pas encore à jour
  // Polygone en PROPORTION (décision du 13/11/2026) : part des points gagnés obtenus avec chaque bonus, en %
  // (Rapide : part des points gagnés sur son service, décision du 25/12/2026, voir G26.pct).
  // Ainsi un élève qui gagne peu de points n'a pas des branches courtes par principe.
  palP:[10,20,30],
  // Score parlant d'un match de SRP : degré 1 < 20 ≤ degré 2 < 60 ≤ degré 3 < 80 ≤ degré 4
  degres:[20,60,80],
  // Étiquettes de la fiche « avant le match »
  faibles:{
    tech:{n:'Technique',L:['Revers','Coup droit','Service','Balles coupées','Balles liftées','Balles rapides']},
    tac:{n:'Tactique',L:['Joue toujours au centre','N’attaque jamais','Attaque trop tôt','Joue toujours au même endroit']},
    mob:{n:'Mobilité',L:['Lent sur les côtés','Collé à la table','Recule trop','Mal placé après son coup']},
    aff:{n:'Affectif',L:['S’énerve vite','Se déconcentre','Se décourage','Rien de particulier']}
  },
  forts:['Coup droit','Revers','Service coupé','Service rapide','Smash','Régularité','Placement'],
  srp:[
    {n:1,k:'R',t:'Le rapide',titre:'Servir avec intention',x:20,
     obj:'Le service est la 1re action tactique du point : tu peux faire ce que tu veux pour embêter l’adversaire, et tu as du temps !',
     bon:'Point gagné en 2 frappes ou moins après mon service',serv:true,
     q:[['Est-ce que je vise une zone particulière au service ? Laquelle et pourquoi ?','Est-ce que je sers fort ? Vite ? Quelle différence et quel intérêt ?','Est-ce que je sers avec effet ? Lequel ? Quelles conséquences sur la trajectoire ?'],
        ['Est-ce que je prends mon temps avant de servir ? Quel intérêt ?','Qu’est-ce que je dois regarder ?','Est-ce que j’imagine le déroulement du point après mon service ?']]},
    {n:2,k:'A',t:'L’architecte',titre:'Jouer dans les espaces libres (direction et profondeur)',x:10,
     obj:'Jouer où n’est pas mon adversaire et le déplacer.',
     bon:'Point gagné sans toucher « la zone interdite » pendant l’échange',
     q:[['Pourquoi jouer où n’est pas l’adversaire ?','Qu’est-ce qu’un « espace libre » ?','Que signifie « fixer l’adversaire » ? Où est-ce le plus intéressant ?'],
        ['Quels sont les paramètres des trajectoires ?','Quel intérêt de varier longueur et direction ?','Est-ce intéressant de se fixer des « routines » ? (« 3 fois long sur le revers puis amorti sur le coup droit »…)']]},
    {n:3,k:'K',t:'Le KO',titre:'Rompre l’échange au bon moment',x:10,
     obj:'Identifier une balle facile à attaquer pour volontairement jouer plus vite ou plus fort et terminer le point.',
     bon:'Point gagné juste après avoir crié « PAN ! » (attaque ou frappe suivante)',
     q:[['Qu’est-ce qu’une balle facilement attaquable ? (trajectoire, vitesse, point de chute)','Quelle différence entre jouer vite et jouer fort ?','Est-ce que j’anticipe et je construis ma rupture ?'],
        ['Suis-je plus à l’aise en coup droit ou en revers ?','Suis-je capable d’accélérer en coup droit ? En revers ?','Quelles conséquences sur mon jeu de jambes et mon placement ?']]},
    {n:4,k:'T',t:'Le tactique',titre:'Identifier les caractéristiques adverses',x:20,tm:6,
     obj:'Décrypter le jeu adverse pour mieux le contrer. Temps mort à 6 balles avec mon observateur ; balles 7 à 12 : j’appuie sur son point faible majeur.',
     bon:'Balles 7 à 12 : point gagné avec la tactique décidée au temps mort',
     q:[['Mon adversaire est-il plus à l’aise en coup droit ou en revers ?','Marque-t-il beaucoup de points gagnants ? Comment ?','Est-il mobile ou plutôt fixe ?'],
        ['Quel serait le point faible technique de mon adversaire ?','Comment puis-je l’exploiter ?']]}
  ],
  // STOM : 3 ateliers chacune. pr = lien avec la vidéo de l'exercice ex : '' conforme, 'proche' ou 'partielle' (variante : avertissement), 'nouveau' (pas de vidéo) ; vn = remarque sur la vidéo.
  // STOM : 3 ateliers chacune. s = seuils [niveau 1, niveau 2] ; moins = « moins de » (museler) ;
  // ex = ton exercice le plus proche (image + vidéo) ; pr = ressemblance ('' quasi identique, 'proche', 'partielle').
  stom:[
    {k:'R',t:'Le rapide',titre:'Servir avec intention',at:[
      {n:1,t:'Servir sur une zone choisie',jeu:'Le jeu des cibles',b:20,u:'cible touchée',
       c:'Toucher le plus de fois possible sa cible sur 20 balles. Le joueur pose sa cible où il veut sur la demi-table adverse, en zone profonde (après les bandes posées sur la table).',
       cr:['Balle dans la paume, je la lance vers le haut d’environ 20 cm','Je la frappe quand elle redescend, avec un rebond dans mon camp (plus le rebond est loin de moi, plus le service est long)','J’oriente mon tamis vers la zone visée et je dose la force de ma frappe'],
       nv:['13 fois la grande cible','10 fois la petite cible'],s:[13,10],ex:'24',pr:''},
      {n:2,t:'Servir fort',jeu:'Le jeu de massacre',b:10,u:'gobelet renversé',
       c:'Détruire les tours de gobelets sur 10 balles.',
       cr:['Je fais un rebond proche du milieu de ma table','Ma trajectoire est tendue et frôle le filet','Je dose la force de ma frappe tout en accompagnant la balle'],
       nv:['Faire tomber 1 tour (3 gobelets)','Renverser 6 gobelets'],s:[3,6],ex:'23',pr:'proche'},
      {n:3,t:'Servir avec les effets coupé et lifté',jeu:'La trancheuse',b:10,u:'effet réussi',
       c:'Réaliser les effets coupé et lifté au service sur 10 balles. Un Pom’do peut aider.',
       cr:['Je lance ma balle vers le haut','Coupé : je la tranche en biais vers le bas ; lifté : en biais vers le haut','J’oriente mon tamis vers la zone visée','Je fouette la balle avec mon poignet'],
       nv:['Réussir 5 effets','Réussir 7 effets en annonçant la demi-table visée'],s:[5,7],ex:'25',pr:'partielle'}]},
    {k:'A',t:'L’architecte',titre:'Jouer dans les espaces libres',at:[
      {n:1,t:'Éviter la zone centrale',jeu:'La zone interdite',b:10,u:'échanges d’un trait',
       c:'Sur 10 balles, réaliser le plus d’échanges avec mon partenaire sans toucher la zone centrale de son côté.',
       cr:['J’oriente mon tamis vers la zone visée en prise « revolver »','Je dose la force de ma frappe','J’alterne gauche / droite / court / long'],
       nv:['10 échanges d’un trait hors de la zone interdite','Idem en alternant gauche et droite'],s:[10,10],ex:'16',pr:''},
      {n:2,t:'Déplacer l’adversaire de gauche à droite',jeu:'L’essuie-glace',b:10,u:'échanges d’un trait',
       c:'Sur 10 balles, jouer alternativement à gauche et à droite sur mes 2 partenaires, qui ne jouent que sur mon coup droit. Réaliser le plus d’échanges avec une balle.',
       cr:['Je prépare mon coup droit en ouvrant le coude et en tirant la raquette vers l’arrière','Pour frapper, je replie le coude en tenant fort ma raquette','En revers, je reste face à la table : frappe « frisbee »','J’oriente mon tamis vers la zone visée'],
       nv:['10 échanges d’un trait en coup droit','10 échanges d’un trait en revers'],s:[10,10],ex:'17',pr:'proche'},
      {n:3,t:'Savoir où jouer avant de frapper',jeu:'Le voyant',b:10,u:'échanges d’un trait',
       c:'Sur 10 balles, réaliser le plus d’échanges en annonçant avant de frapper le numéro de la zone visée.',
       cr:['Je connais le numéro des zones','J’annonce la zone visée avant de frapper','J’oriente mon tamis vers la zone visée','Je suis mobile, en appui sur la plante des pieds, pour frapper plus de balles avec mon côté fort'],
       nv:['7 échanges d’un trait, coup droit seulement','10 échanges d’un trait'],s:[7,10],ex:'19',pr:'partielle'}]},
    {k:'K',t:'Le KO',titre:'Rompre l’échange au bon moment',at:[
      {n:1,t:'Accélérer chaque balle en coup droit',jeu:'La gifle',b:20,u:'smash',
       c:'Réaliser des smashs grâce aux partenaires qui, en jouant par le bas, visent la zone centrale de ma table. Un Pom’do peut aider.',
       cr:['Balle haute et lente au milieu de ma table : j’arme mon coup droit à hauteur d’épaule en dépliant le coude','Je frappe au sommet du rebond, le coude toujours sous la raquette','Je transfère mon poids vers la jambe avant en tournant le buste ; l’avant-bras se replie'],
       nv:['13 smashs qui touchent la demi-table adverse','10 smashs gagnants (non retournés)'],s:[13,10],ex:'31',pr:''},
      {n:2,t:'Attendre la balle favorable',jeu:'Le détective',b:20,u:'point gagné',
       c:'Jouer alternativement à gauche et à droite, zone revers interdite. À un moment, un partenaire joue une balle en cloche et lente : l’attaquer pour rompre l’échange.',
       cr:['Je prépare mon coup droit en tirant la raquette vers l’arrière','Pour frapper, je replie le coude en tenant fort la raquette et j’oriente mon tamis vers la zone visée'],
       nv:['7 points gagnés par accélération sur la balle facile','10 points gagnés'],s:[7,10],ex:'32',pr:'partielle'},
      {n:3,t:'Prévoir la rupture',jeu:'Le chasseur',b:20,u:'point gagné après « PAN ! »',
       c:'Sur 20 balles, annoncer « PAN ! » avant de frapper, au moment où je compte terminer le point. Partenaire « neutre » : il ne prend pas l’avantage.',
       cr:['Je manœuvre mon partenaire pour obtenir une balle facile','Quand je repère une balle favorable, j’annonce « PAN ! »'],
       nv:['8 points gagnés juste après « PAN ! », partenaire neutre','Idem, partenaire « adversaire »'],s:[8,8],ex:'33',pr:'',vn:'Dans la vidéo, on crie « Banco ! » : chez nous, c’est « PAN ! ».'}]},
    {k:'T',t:'Le tactique',titre:'Identifier les caractéristiques adverses',at:[
      {n:1,t:'Servir varié',jeu:'L’incertitude',b:20,u:'point gagné vite',
       c:'Réaliser des services variés en vitesse, direction, hauteur et effet pour voir comment s’adapte le relanceur et où il est le moins à l’aise.',
       cr:['Avant de servir, je regarde le placement de l’adversaire et s’il est droitier ou gaucher ; dans le doute, je sers côté revers','Je modifie mes services à chaque point jusqu’à marquer facilement ; si je marque vite, je continue'],
       nv:['6 points gagnés en moins de 4 frappes, service compris','10 points gagnés en moins de 3 frappes'],s:[6,10],ex:null,pr:'nouveau'},
      {n:2,t:'Fixer le point faible adverse',jeu:'Le fixateur',b:20,u:'point gagné',
       c:'Jouer toutes mes frappes du même côté tant que je ne perds pas 2 points d’affilée ; sinon je change de côté. Je peux changer de côté seulement pour rompre l’échange.',
       cr:['Je commence côté revers, souvent le côté faible','J’utilise surtout mon coup fort pour viser ; je suis mobile','J’attends la faute adverse en variant mes trajectoires, ou je romps dans l’espace libre'],
       nv:['7 points gagnés en fixant un même côté','10 points gagnés'],s:[7,10],ex:'4',pr:'proche'},
      {n:3,t:'Museler l’adversaire',jeu:'Le stratège',b:20,u:'point marqué par l’adversaire avec son bonus',moins:true,
       c:'Mon adversaire annonce son bonus (rapide, architecte ou KO). Je dois à tout prix l’empêcher de marquer avec.',
       cr:['Dès que l’adversaire annonce son bonus, je cherche comment le contrer et j’en parle avec mon observateur','Je gagne du temps, je joue sur son point faible, je soigne déplacement, placement, replacement','Je suis mon plan de jeu pour le contrer'],
       nv:['Il marque moins de 8 points avec son bonus','Il marque moins de 5 points avec son bonus'],s:[8,5],ex:null,pr:'nouveau'}]}
  ],
  // Étoile AFL2 / AFL3 : descripteurs repris du « radar B » d'Arnaud (4 niveaux).
  role:[
    {k:'pj',afl:'AFL2',n:'Projet de jeu',d:['Non renseigné','Sommaire','Adapté','Pertinent pour gagner le match']},
    {k:'cc',afl:'AFL2',n:'Concentration',d:['Se laisse perturber facilement','Joue sans se soucier du déroulement du point','Lucide sur l’échange en cours','Idem, et anticipe l’évolution du match']},
    {k:'mo',afl:'AFL2',n:'Motivation',d:['Jet de raquette, râle contre l’adversaire','Râle contre soi','Reste calme en toutes circonstances','S’encourage et positive']},
    {k:'ob',afl:'AFL3',n:'Observateur',d:['Non préoccupé','Des erreurs','Appliqué','Fiable et utile pour le joueur']},
    {k:'at',afl:'AFL3',n:'Attitude',d:['Triche volontairement','Désaccords manifestes','Accepte de remettre le point en jeu','Loyal et positif']},
    {k:'ar',afl:'AFL3',n:'Arbitrage',d:['Ne connaît pas le règlement','Des erreurs','Maîtrise le règlement','Sait justifier une décision']}
  ],
  // Ordre des 4 matchs à la table : [joueur 1, joueur 2, observateur du 1, observateur du 2] (index 0 à 3 = A, B, C, D).
  // Chacun joue 2 matchs ; à son 2e match, il affronte un joueur qu'il a observé (match 1 ou 2).
  rot:[[0,1,2,3],[2,3,0,1],[0,2,1,3],[1,3,0,2]],
  // Table de 3 (26/12/2026), pour compléter quand l'effectif ne tombe pas juste : 3 matchs, chacun en joue 2, le 3e observe les deux joueurs.
  // Un joueur (B) enchaîne contre un adversaire qu'il n'a pas vu jouer : il garde ses points forts.
  rot3:[[0,1,2,2],[1,2,0,0],[2,0,1,1]],
  // Table de 3 avec un marqueur dispensé (index 3) : chaque joueur retrouve son observateur.
  rot3d:[[0,1,3,2],[1,2,3,0],[2,0,1,3]],
  balles:12
};
// Ordre des matchs d'une table de n joueurs (dsp : un marqueur dispensé est à la table)
G26.rotDe=(n,dsp)=>n===3?(dsp?G26.rot3d:G26.rot3):G26.rot;
// Tournoi ATP (règlement d'Arnaud Boissière) : points du vainqueur selon l'écart de rang au classement de début de séance.
G26.atp={
  // vainqueur classé k rangs SOUS l'adversaire (il bat un mieux classé) : k=1..5+ ; k<0 : il bat un moins bien classé
  dessus:[3.5,4,4.5,5,5.5],dessous:[3,2.5,2,1.5,1],perdu:0.5,refus:-2,maxMemeAdv:2,points:11,
  table:'ATP_Matchs'
};
// Points du vainqueur : rW, rL = rangs (1 = premier) au début de la séance
G26.atpGain=(rW,rL)=>{const d=rW-rL;if(d>0)return G26.atp.dessus[Math.min(d,5)-1];if(d<0)return G26.atp.dessous[Math.min(-d,5)-1];return G26.atp.dessous[0]};
// Nom court pour Grist (RGPD) : « Léa M. ». Les mots en MAJUSCULES sont le nom de famille.
G26.court=n=>{const w=String(n||'').trim().split(/\s+/).filter(Boolean);if(w.length<2)return w.join('');
  let nom=w.filter(x=>x.length>1&&x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x));if(!nom.length||nom.length===w.length)nom=[w[w.length-1]];
  const pre=w.filter(x=>!nom.includes(x));return pre.join(' ')+' '+nom[0][0].toUpperCase()+'.'};
// Noms courts uniques dans une classe (« Léa M. », sinon « Léa MA. »)
G26.courts=L=>{const m={},cnt={};L.forEach(n=>{const c=G26.court(n);cnt[c]=(cnt[c]||0)+1});
  L.forEach(n=>{let c=G26.court(n);if(cnt[c]>1){const w=String(n).trim().split(/\s+/),nom=w.find(x=>x.length>1&&x===x.toUpperCase())||w[w.length-1];c=c.replace(/ .\.$/,' '+nom.slice(0,3).toUpperCase()+'.')}m[n]=c});
  const par={};L.forEach(n=>(par[m[n]]=par[m[n]]||[]).push(n)); // 25/12/2026 : Léa MARTIN et Léa MARCHAND → « Léa MART. » et « Léa MARC. »
  Object.values(par).filter(g=>g.length>1).forEach(g=>{for(let k=4;k<=20;k++){const t=g.map(n=>{const w=String(n).trim().split(/\s+/),nom=w.find(x=>x.length>1&&x===x.toUpperCase())||w[w.length-1];return G26.court(n).replace(/ .\.$/,' '+nom.slice(0,k).toUpperCase()+'.')});
    if(new Set(t).size===g.length){g.forEach((n,i)=>m[n]=t[i]);break}}});
  return m};
// Classement ATP : points cumulés (objet nom → points). Rang = 1 + nombre d'élèves qui ont plus de points : à points égaux, même rang
// (25/12/2026 ; avant, l'ordre alphabétique départageait à l'écran et dans la note, mais pas dans le calcul des gains).
G26.rangs=(L,pts)=>{const P=L.map(n=>+((pts||{})[n]||0)),r={};L.forEach((n,i)=>r[n]=1+P.filter(x=>x>P[i]).length);return r};
// Personne n'a encore de point (1re séance) : tout le monde est à égalité, aucun rang à afficher
G26.sansPoint=pts=>!Object.values(pts||{}).some(v=>+v);
// Rangs servant au calcul des points ATP (règle des absents, décidée le 13/11/2026) :
// - les absents et dispensés du jour ne comptent pas dans l'écart (sauf s'ils ont joué quand même) ;
// - à points égaux, rang égal (1re séance : tout le monde à 0, écart 0, et non l'ordre alphabétique).
G26.nrm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
G26.rangsG=(L,pts,abs,joue)=>{const A=new Set((abs||[]).map(G26.nrm)),J=new Set((joue||[]).map(G26.nrm)),P=pts||{},r={};
  const ici=L.filter(n=>!A.has(G26.nrm(n))||J.has(G26.nrm(n)));
  ici.forEach(n=>{const p=+(P[n]||0);r[n]=1+ici.filter(x=>+(P[x]||0)>p).length});return r};
/* ---------- 25/12/2026 : même match saisi sur deux téléphones ----------
   L'heure de début d'un match est dans son identifiant (créé au premier point), l'heure de fin dans ts.
   On ne joue pas deux matchs à la fois : mêmes joueurs ET saisies qui se chevauchent d'au moins 45 s = même match,
   de même qu'un score identique retapé en moins de 45 s dans les 10 minutes. La première saisie validée compte, l'autre non.
   Même vainqueur et score proche (2 points) exigés ; sinon {sur:0} : les deux comptent, le prof est prévenu.
   Heure de début inconnue (anciens matchs, démo) ou match validé par le prof (ok) : jamais de doublon. Renvoie {id du doublon : {de:id gardé, sur:1|0}}. */
G26.atpDebut=m=>{const i=String(m.id||''),t=/^[0-9a-z]{9,12}$/.test(i)?parseInt(i.slice(0,8),36)/1000:0;return t&&m.ts&&m.ts-t>-60&&m.ts-t<3*3600?Math.min(t,m.ts):null};
G26.atpDuree=m=>{const d=G26.atpDebut(m);return d==null?null:Math.max(0,Math.round(m.ts-d))};
G26.atpDoublons=L=>{const r={},vus={};
  L.slice().sort((x,y)=>(x.ts||0)-(y.ts||0)||(String(x.id)<String(y.id)?-1:1)).forEach(m=>{const d=G26.atpDebut(m);if(d==null)return;
    const a=G26.nrm(m.a),b=G26.nrm(m.b),k=[a,b].sort().join('|'),w=m.sa>m.sb?a:b,p=Math.min(m.sa,m.sb),P=vus[k]||(vus[k]=[]);
    const x=P.find(y=>Math.min(y.f,m.ts)-Math.max(y.d,d)>=45||(y.w===w&&y.p===p&&m.ts-d<45&&m.ts-y.f<600)),sur=x&&x.w===w&&Math.abs(x.p-p)<=2?1:0;
    if(x&&!m.ok)r[m.id]={de:x.id,sur};if(!sur||m.ok)P.push({id:m.id,d,f:m.ts,w,p})});
  return r};
/* ---------- 25/12/2026 : QR du cours vraiment léger ----------
   Points ATP, absents, polygones, priorités et avatars voyagent par NUMÉRO d'élève dans la liste de la classe, plus par nom.
   ln = [effectif, empreinte de la liste] : si la liste du téléphone est différente (élève ajouté), les numéros ne
   correspondent plus ; deQR renvoie alors {liste:false} et l'appli demande le QR d'inscription.
   at = [séance, points (2 caractères par élève), numéros des absents]
   hi = SCE et priorités en bits (petits nombres = peu de bits : 3 SCE de 32 élèves tiennent dans environ 250 caractères)
   hs = points gagnés sur son service à chaque SCE, en bits, pour les élèves présents dans hi (à part, pour que la v1.80 lise encore hi)
   hx = [[SCE n°, numéros des élèves dont cette SCE n'est pas complète]…] : ils la refont sans être comptés comme volontaires (26/12/2026)
   tb = [séance, SCE n°, numéro de table de chaque élève en bits (0 = aucune), marqueurs dispensés [[table, numéro d'élève]…]] :
        tables composées par le professeur (prof-tables.js, 26/12/2026) ; le téléphone trouve la sienne tout seul
   va = avatars (1 caractère par élève, QR d'inscription seulement, pour une borne sur une autre tablette). */
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ecrireBits=()=>{const B=[],n=(v,l)=>{for(let i=l-1;i>=0;i--)B.push(v>>i&1)};return {n,rice(v,k){for(let i=v>>k;i>0;i--)B.push(1);B.push(0);n(v&(1<<k)-1,k)},
  txt(){let s='';for(let i=0;i<B.length;i+=6){let v=0;for(let j=0;j<6;j++)v=v*2+(B[i+j]||0);s+=B64[v]}return s}}};
const lireBits=t=>{let p=0;const bit=()=>{const c=B64.indexOf(t.charAt(Math.floor(p/6)));return (Math.max(0,c)>>(5-p++%6))&1},n=l=>{let v=0;while(l-->0)v=v*2+bit();return v};return {n,rice(k){let q=0;while(bit()&&q<99)q++;return (q<<k)+n(k)}}};
// les 41 choix possibles de 0 à 3 priorités dans l'ordre : '', 'R', …, 'TKA'
const PRIO=['',...'RAKT'].concat([...'RAKT'].flatMap(a=>[...'RAKT'].filter(b=>b!==a).map(b=>a+b)),[...'RAKT'].flatMap(a=>[...'RAKT'].filter(b=>b!==a).flatMap(b=>[...'RAKT'].filter(c=>c!==a&&c!==b).map(c=>a+b+c))));
G26.empreinte=L=>{let h=2166136261;const t=L.map(G26.nrm).join('|');for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)};
G26.versQR=(L,d)=>{const parNom=o=>{const r={};Object.entries(o||{}).forEach(([n,v])=>r[G26.nrm(n)]=v);return n=>r[G26.nrm(n)]};
  const q={ln:[L.length,G26.empreinte(L)]};
  if(d.atp){const P=parNom(d.atp.p),A=(d.atp.ab||[]).map(G26.nrm);q.at=[d.atp.s,L.some(n=>P(n))?L.map(n=>Math.max(0,Math.min(1295,Math.round((+P(n)||0)*2)+72)).toString(36).padStart(2,'0')).join(''):''];
    const ab=L.map((n,i)=>A.includes(G26.nrm(n))?i:-1).filter(i=>i>=0);if(ab.length)q.at.push(ab)}
  const H=parNom(d.h),N=[...new Set(L.flatMap(n=>Object.keys((H(n)||{}).s||{})))].sort();
  if(N.length){const w=ecrireBits();w.n(N.length,2); // bonus R, A, K, T puis points gagnés sans bonus
    N.forEach(k=>{w.n(+k,2);L.forEach(n=>{const h=H(n),v=h&&h.s&&h.s[k];w.n(v?1:0,1);if(!v)return;const b=v.reduce((a,x)=>a+x,0);v.forEach(x=>w.rice(x,1));w.rice(Math.max(0,(h.p&&h.p[k]!=null?h.p[k]:b)-b),2)})});
    L.forEach(n=>w.n(Math.max(0,PRIO.indexOf(((H(n)||{}).ch||[]).join('').slice(0,3))),6));q.hi=w.txt();
    const x=ecrireBits();let su=0; // 0 = inconnu, sinon 1 + points gagnés sur son service sans Rapide
    N.forEach(k=>L.forEach(n=>{const h=H(n),v=h&&h.s&&h.s[k];if(!v)return;const ps=h.sv&&h.sv[k];if(ps!=null)su=1;x.rice(ps!=null?Math.max(0,ps-v[0])+1:0,1)}));if(su)q.hs=x.txt();
    const X=N.map(k=>[k].concat(L.map((n,i)=>((H(n)||{}).x||{})[k]?i:-1).filter(i=>i>=0))).filter(a=>a.length>1);if(X.length)q.hx=X}
  if(d.tb&&d.tb.t&&d.tb.t.length){const w=ecrireBits(),T={},M=[];d.tb.t.forEach((J,k)=>J.forEach(n=>T[G26.nrm(n)]=k+1));L.forEach(n=>w.n(Math.min(15,T[G26.nrm(n)]||0),4));
    Object.entries(d.tb.d||{}).forEach(([k,n])=>{const i=L.findIndex(x=>G26.nrm(x)===G26.nrm(n));if(i>=0)M.push([+k+1,i])});q.tb=[d.tb.s,d.tb.sce,w.txt()];if(M.length)q.tb.push(M)}
  if(d.av&&d.ids)q.va=L.map(n=>{const i=d.ids.indexOf(d.av[n]);return i<0?'.':i.toString(36)}).join('');
  return q};
G26.deQR=(L,q,ids)=>{if(!q||!q.ln)return null;if(q.ln[0]!==L.length||q.ln[1]!==G26.empreinte(L))return {liste:false};
  const r={liste:true};
  if(q.at){const [s,t,ab]=q.at,p={};if(t)L.forEach((n,i)=>{const v=(parseInt(t.slice(i*2,i*2+2),36)-72)/2;if(v)p[n]=v});r.atp={s:+s,p};if(ab&&ab.length)r.atp.ab=ab.map(i=>L[i]).filter(Boolean)}
  if(q.hi){const w=lireBits(q.hi),x=q.hs?lireBits(q.hs):null,O=L.map(()=>({s:{},p:{}})),K=[];for(let j=w.n(2);j>0;j--){const k=w.n(2);K.push(k);O.forEach(o=>{if(!w.n(1))return;const v=[0,0,0,0].map(()=>w.rice(1));o.s[k]=v;o.p[k]=v.reduce((a,x)=>a+x,0)+w.rice(2)})}
    if(x)K.forEach(k=>O.forEach(o=>{if(!o.s[k])return;const n=x.rice(1);if(n)(o.sv=o.sv||{})[k]=o.s[k][0]+n-1}));
    (q.hx||[]).forEach(([k,...I])=>I.forEach(i=>{if(O[i])(O[i].x=O[i].x||{})[k]=1}));
    r.h={};O.forEach((o,i)=>{const c=PRIO[w.n(6)]||'';if(c)o.ch=[...c];if(Object.keys(o.s).length)r.h[L[i]]=o})}
  if(q.tb){const [s,sce,t,M]=q.tb,w=lireBits(t),T={};L.forEach(n=>{const k=w.n(4);if(k)(T[k]=T[k]||[]).push(n)});r.tb={s:+s,sce:+sce,t:T};if(M){r.tb.d={};M.forEach(([k,i])=>{if(L[i])r.tb.d[k]=L[i]})}}
  if(q.va&&ids){r.av={};L.forEach((n,i)=>{const c=q.va[i];if(c&&c!=='.'&&ids[parseInt(c,36)])r.av[n]=ids[parseInt(c,36)]})}
  return r};
G26.brK=Object.fromEntries(G26.br.map(b=>[b.k,b]));
// Score parlant d'un match de SRP et son degré
G26.degre=s=>s>=G26.degres[2]?4:s>=G26.degres[1]?3:s>=G26.degres[0]?2:1;
// Niveau du polygone (0 à 4) pour un nombre de bonus
// % de chaque bonus (v = [R,A,K,T] en nombre) parmi les points gagnés (pts).
// 25/12/2026 : Rapide n'est possible que sur son service ; il est donc rapporté aux points gagnés SUR SON SERVICE (ps).
// Avant, sa branche sortait deux fois trop courte et envoyait vers ce thème des élèves qui n'en avaient pas besoin.
// ps inconnu (QR d'un outil prof pas à jour) : ancien calcul, sur tous les points gagnés.
G26.pct=(v,pts,ps)=>v.map((x,i)=>{const d=i===0&&ps!=null?ps:pts;return d>0?Math.min(100,Math.round(100*x/d)):0});
// Qui sert à la balle i (0 à 11) : 2 services chacun
G26.serveur=(premier,i)=>Math.floor(i/2)%2===0?premier:(premier==='a'?'b':'a');
G26.niveau=(n,pal)=>{const p=pal||G26.paliers;return n>=p[2]?4:n>=p[1]?3:n>=p[0]?2:n>0?1:0};
if(typeof module!=='undefined')module.exports=G26;
