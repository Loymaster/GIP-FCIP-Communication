// Moteur de rendu des visuels GIP FCIP (calques + modèles)
(function(){
const PRESETS={
 charte:{l:'Dégradé charte',bgType:'grad',bg1:'#154194',bg2:'#5BC1DC',angle:180,title:'#FFFFFF',text:'#FFFFFF',accent:'#F39200',accentText:'#FFFFFF',card:'#FFFFFF',cardText:'#154194',motif:true},
 nuit:{l:'Dégradé foncé',bgType:'grad',bg1:'#203667',bg2:'#2A5AA5',angle:180,title:'#FFFFFF',text:'#E3E5F1',accent:'#F39200',accentText:'#FFFFFF',card:'#FFFFFF',cardText:'#154194',motif:true},
 bleu:{l:'Bleu',bgType:'solid',bg1:'#154194',bg2:'#154194',angle:180,title:'#FFFFFF',text:'#E3E5F1',accent:'#F39200',accentText:'#FFFFFF',card:'#FFFFFF',cardText:'#154194',motif:false},
 orange:{l:'Orange',bgType:'solid',bg1:'#F39200',bg2:'#F39200',angle:180,title:'#FFFFFF',text:'#FFFFFF',accent:'#154194',accentText:'#FFFFFF',card:'#FFFFFF',cardText:'#154194',motif:false},
 alt:{l:'Fond alternatif',bgType:'solid',bg1:'#E3E5F1',bg2:'#E3E5F1',angle:180,title:'#154194',text:'#5A5E67',accent:'#F39200',accentText:'#FFFFFF',card:'#FFFFFF',cardText:'#154194',motif:false},
 blanc:{l:'Blanc',bgType:'solid',bg1:'#FFFFFF',bg2:'#FFFFFF',angle:180,title:'#154194',text:'#5A5E67',accent:'#F39200',accentText:'#FFFFFF',card:'#E3E5F1',cardText:'#154194',motif:false}};
const ASSET={fond:'assets/fond-lignes.png',rf:'assets/logos/republique-francaise.png','logo-gip':'assets/logos/gip-fcip.png','logo-dava':'assets/logos/dava.png','logo-dabm':'assets/logos/dabm.png','logo-cafoc':'assets/logos/cafoc.png','logo-cfa':'assets/logos/cfa.png'};
const LOGO_OF={'GIP FCIP':'logo-gip',DAVA:'logo-dava',DABM:'logo-dabm',CAFOC:'logo-cafoc','CFA-A':'logo-cfa',PEI:'logo-gip',PMSG:'logo-gip'};
const ICONS=['groupe','calendrier','monde','ordinateur','medaille','diplome','coche','cible','ampoule','engrenage','cle','livre','lieu','personne','email','bulle','graphique','micro','haut-parleur','main','reflexion','drapeau','coeur','lecture','image','video','telecharger','partager','fleche','cercle','exclamation','linkedin','instagram'];
const ICONS_DEF=['groupe','medaille','coche','calendrier','cible'];
const TYPES={
 annonce:{l:'Annonce',d:'Informations officielles, événements, chiffres clés',v:[['a','Titre fort'],['b','Chiffre clé'],['c','Bandeau photo'],['d','Encadré'],['e','Grand titre'],['f','Diagonale'],['g','Chiffres clés']]},
 forum:{l:'Forum / événement',d:'Présence à un forum, un salon, des portes ouvertes',v:[['a','Modèle CFA forums'],['b','Agenda'],['c','Date en grand']]},
 story:{l:'Storytelling',d:'Témoignages et parcours de bénéficiaires',v:[['a','Portrait'],['b','Photo pleine'],['c','Citation centrée']]},
 offre:{l:'Offre de service',d:'Présenter un service, avec un appel à l’action',v:[['a','Points forts'],['b','Photo + offre'],['c','Carte'],['d','Photo en cercle']]},
 peda:{l:'Pédagogique',d:'Expliquer une notion, un dispositif, une démarche',v:[['a','Le saviez-vous ?'],['b','Étapes'],['c','Vrai ou faux ?']]},
 contenu:{l:'Diapo de contenu',d:'Pour les carrousels',v:[['a','Numérotée'],['b','Avec photo'],['c','Liste']]},
 fin:{l:'Diapo de fin',d:'Pour les carrousels',v:[['a','Contact']]}};
const FIELDS={
 annonce_a:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Sous-titre','text'],['info','Bandeau (date, lieu)','text'],['cta','Appel à l’action','text']],
 annonce_b:[['kicker','Surtitre','text'],['chiffre','Chiffre','text'],['titre','Légende du chiffre','area'],['sous','Précision','text'],['cta','Appel à l’action','text']],
 forum_a:[['ligne1','Structure (surlignée)','text'],['titre','Suite du titre','text'],['sous','Annonce','text'],['label','Introduction des dates','text'],['dates','Dates (une par ligne)','lines'],['cta','Appel à l’action','text']],
 forum_b:[['kicker','Surtitre','text'],['titre','Titre','area'],['dates','Dates et lieux (date | lieu, une par ligne)','lines'],['cta','Appel à l’action','text']],
 story_a:[['kicker','Surtitre','text'],['citation','Citation','area'],['auteur','Nom','text'],['role','Parcours','text'],['photo','Portrait','photo']],
 story_b:[['kicker','Étiquette','text'],['citation','Citation','area'],['auteur','Nom','text'],['role','Parcours','text'],['photo','Photo','photo'],['cta','Appel à l’action','text']],
 offre_a:[['kicker','Surtitre','text'],['titre','Accroche','area'],['items','Points forts (un par ligne)','lines'],['cta','Bouton','text']],
 offre_b:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Description','area'],['cta','Bouton','text'],['photo','Photo','photo']],
 peda_a:[['kicker','Étiquette','text'],['titre','Question','area'],['sous','Réponse','area'],['cta','Appel à l’action','text']],
 peda_b:[['kicker','Surtitre','text'],['titre','Titre','area'],['items','Étapes (une par ligne)','lines'],['cta','Appel à l’action','text']],
 contenu_a:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Texte','area']],
 fin_a:[['titre','Titre','area'],['sous','Texte','text'],['cta','Contact','text']],
 annonce_c:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Sous-titre','text'],['info','Bandeau (date, lieu)','text'],['cta','Appel à l’action','text'],['photo','Photo','photo']],
 annonce_d:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Sous-titre','text'],['info','Bandeau (date, lieu)','text'],['cta','Appel à l’action','text']],
 forum_c:[['kicker','Surtitre','text'],['jour','Jour','text'],['mois','Mois','text'],['titre','Titre','area'],['sous','Lieu','text'],['info','Horaires','text'],['cta','Appel à l’action','text']],
 story_c:[['kicker','Étiquette','text'],['citation','Citation','area'],['auteur','Nom','text'],['role','Parcours','text']],
 offre_c:[['kicker','Surtitre','text'],['titre','Accroche','area'],['items','Points forts (un par ligne)','lines'],['cta','Bouton','text']],
 peda_c:[['kicker','Étiquette','text'],['titre','Affirmation','area'],['verdict','Verdict (Vrai / Faux)','text'],['sous','Explication','area'],['cta','Appel à l’action','text']],
 contenu_b:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Texte','area'],['photo','Photo','photo']],
 contenu_c:[['kicker','Surtitre','text'],['titre','Titre','area'],['items','Points (un par ligne)','lines']],
 annonce_e:[['kicker','Étiquette','text'],['titre','Titre','area'],['sous','Phrase d’appui','area'],['cta','Appel à l’action','text']],
 annonce_f:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Sous-titre','text'],['info','Bandeau (date, lieu)','text'],['cta','Appel à l’action','text'],['photo','Photo','photo']],
 annonce_g:[['kicker','Surtitre','text'],['titre','Titre','area'],['chiffres','Chiffres clés (valeur | libellé, un par ligne)','lines'],['cta','Appel à l’action','text']],
 offre_d:[['kicker','Surtitre','text'],['titre','Titre','area'],['sous','Description','area'],['cta','Bouton','text'],['photo','Photo','photo']]};
const DEF={
 annonce_a:{kicker:'Annonce',titre:'Le GIP FCIP à la Foire de Châlons 2026',sous:'Retrouvez nos conseillers VAE, apprentissage et formation',info:'Du 28 août au 7 septembre 2026',cta:'Plus d’informations en commentaire'},
 annonce_b:{kicker:'Erasmus+',chiffre:'523',titre:'mobilités Erasmus+ réalisées sur les trois derniers exercices',sous:'Un engagement concret pour l’inclusion',cta:''},
 forum_a:{ligne1:'Le CFA',titre:'de l’académie de Reims',sous:'Sera présent au forum de Charleville-Mézières',label:'Aux dates suivantes :',dates:'Le mardi 17 novembre 2026\nLe mercredi 18 novembre 2026',cta:''},
 forum_b:{kicker:'Agenda',titre:'Forums emploi et alternance de novembre',dates:'17 NOV. | Charleville-Mézières\n19 NOV. | Reims · Parc des expositions\n24 NOV. | Troyes · Espace Argence',cta:'Venez rencontrer nos conseillers'},
 story_a:{kicker:'Témoignage',citation:'« La VAE m’a permis de faire reconnaître dix ans d’expérience auprès des enfants. »',auteur:'Sophie, 42 ans',role:'Diplômée du CAP AEPE par la VAE',forme:'cercle'},
 story_b:{kicker:'Mobilité Erasmus+',citation:'« Partir trois semaines en Irlande a changé ma façon de travailler. »',auteur:'Lina',role:'Apprentie, mobilité à Cork',cta:''},
 offre_a:{kicker:'Apprentissage',titre:'Qui remplacera vos départs à la retraite dans 2 ou 3 ans ?',items:'Un apprenti formé à vos méthodes\nDes aides à l’embauche en 2026\nUn suivi par le CFA académique',cta:'Contactez le CFA académique'},
 offre_b:{kicker:'Formation de formateurs',titre:'Titre professionnel Formateur professionnel d’adultes',sous:'Information collective le jeudi 12 novembre à 14h',cta:'Inscription : lien en commentaire'},
 peda_a:{kicker:'Le saviez-vous ?',titre:'Qu’est-ce que l’AFEST ?',sous:'L’action de formation en situation de travail permet de se former directement sur son poste, avec un accompagnement structuré.',cta:''},
 peda_b:{kicker:'La VAE en 3 étapes',titre:'Faire reconnaître son expérience',items:'Recevabilité : vérifier que votre expérience correspond au diplôme\nDossier : décrire vos activités avec un accompagnateur\nJury : présenter votre parcours',cta:''},
 contenu_a:{kicker:'Étape',titre:'Titre de la diapositive',sous:'Texte court qui développe l’idée de la diapositive.'},
 annonce_c:{kicker:'Portes ouvertes',titre:'Venez découvrir le CFA académique',sous:'Rencontrez les équipes et les apprentis',info:'Samedi 14 mars 2026 · 9h-13h',cta:''},
 annonce_d:{kicker:'Nouveau',titre:'Le GIP FCIP ouvre une antenne à Troyes',sous:'Un accueil de proximité pour la VAE et la formation',info:'',cta:''},
 forum_c:{kicker:'Forum',jour:'17',mois:'Nov.',titre:'Forum de l’alternance',sous:'Charleville-Mézières · Parc des expositions',info:'De 9h à 17h',cta:'Retrouvez-nous sur le stand du CFA'},
 story_c:{kicker:'Témoignage',citation:'« J’ai appris un métier tout en étant payée : l’apprentissage a été la meilleure décision. »',auteur:'Inès, 20 ans',role:'Apprentie en BTS'},
 offre_c:{kicker:'Formation de formateurs',titre:'Développez vos compétences pédagogiques',items:'Des modules courts\nDes formateurs experts\nUne attestation de formation',cta:'Découvrir le catalogue'},
 peda_c:{kicker:'Vrai ou faux ?',titre:'La VAE est réservée aux salariés.',verdict:'Faux',sous:'Toute personne justifiant d’au moins un an d’expérience en lien avec le diplôme peut demander une VAE.',cta:''},
 contenu_b:{kicker:'',titre:'Titre de la diapositive',sous:'Texte court qui accompagne la photo.'},
 contenu_c:{kicker:'',titre:'À retenir',items:'Premier point\nDeuxième point\nTroisième point'},
 annonce_e:{kicker:'VAE',titre:'Votre expérience vaut un diplôme',sous:'Le DAVA vous accompagne à chaque étape',cta:''},
 annonce_f:{kicker:'Apprentissage',titre:'Il reste des places pour la rentrée',sous:'Des contrats possibles jusqu’en décembre',info:'Candidatures ouvertes',cta:''},
 annonce_g:{kicker:'En chiffres',titre:'Le CFA académique',chiffres:'00 % | de réussite aux examens\n00 | apprentis formés\n00 % | en emploi six mois après',cta:''},
 offre_d:{kicker:'Formation de formateurs',titre:'Animer une formation avec l’IA',sous:'Une journée pour découvrir des usages concrets en formation',cta:'Inscription : lien en commentaire'},
 fin_a:{titre:'Envie d’en savoir plus ?',sous:'Contactez le GIP FCIP de l’académie de Reims',cta:'ce.gip@ac-reims.fr · 03 26 61 65 65'}};
const OWN_CTA=['offre','fin'];

const FF=(fam,w,s,it)=>(it?'italic ':'')+w+' '+Math.max(1,Math.round(s))+'px "'+fam+'", Arial, sans-serif';
function setLS(ctx,v){try{ctx.letterSpacing=(v||0)+'px';}catch(e){}}
// Mots clés en relief (assets/js/mots-cles.js) : *gras* et _italique_ dans la ligne
const MC=()=>window.MotsCles;
const hasMk=t=>!!(MC()&&/[*_]/.test(t||'')&&MC().aMarques(t));
const FIT={r:1};   // plus forte réduction subie par un texte ajusté (1 = taille prévue), pour l'agrandissement automatique
function fontParts(f){const m=/^(italic |oblique )?(?:(normal|bold|\d+) )?([\d.]+)px (.*)$/.exec(f);return m?{it:!!m[1],w:m[2]==='bold'?700:m[2]&&m[2]!=='normal'?+m[2]:400,s:+m[3],fam:m[4]}:null;}
// Lignes d'un texte balisé : mots faits de morceaux de polices différentes. Police de base : ctx.font.
// Un texte de titre (graisse 700 ou plus) qui porte des mots en gras passe en Medium, pour que les mots clés ressortent.
function richLines(ctx,text,w){text=INS(text);const base=ctx.font,P=fontParts(base),runs=MC().enRuns(text);const heavy=!!P&&P.w>=700&&runs.some(r=>r.b&&r.t.trim());
 const fnt=r=>P?(((r.i||P.it)?'italic ':'')+(r.b?Math.max(800,P.w):heavy?500:P.w)+' '+P.s+'px '+P.fam):base;const memo={};
 const mw=(f,t)=>{const k=f+'|'+t;if(memo[k]==null){ctx.font=f;memo[k]=ctx.measureText(t).width;}return memo[k];};
 const paras=[[]];let word=null;
 for(const r of runs){const f=fnt(r);for(const part of r.t.split(/(\n|[^\S\n\u00A0\u202F]+)/)){if(!part)continue;if(part==='\n'){word=null;paras.push([]);continue;}if(/^[^\S\u00A0\u202F]+$/.test(part)){word=null;continue;}
  if(!word){word={segs:[],w:0};paras[paras.length-1].push(word);}const sw=mw(f,part);word.segs.push({t:part,f,b:r.b,i:r.i,w:sw});word.w+=sw;}}
 ctx.font=base;const spw=ctx.measureText(' ').width;const out=[];
 for(const ws of paras){let line=[],lw=0;for(const wd of ws){const add=(line.length?spw:0)+wd.w;if(lw+add>w&&line.length){out.push({ws:line,w:lw});line=[wd];lw=wd.w;}else{line.push(wd);lw+=add;}}out.push({ws:line,w:lw});}
 while(out.length>1&&!out[out.length-1].ws.length)out.pop();out.spw=spw;return out;}
// espaces insécables (typographie française) : un « ! », un « ? » ou un « : » ne reste jamais seul en début de ligne
const INS=t=>MC()&&MC().insecables?MC().insecables(t):t;
function wrapT(ctx,text,w){text=INS(text);if(hasMk(text)){const L=richLines(ctx,text,w);const res=L.map(l=>l.ws.map(x=>x.segs.map(g=>g.t).join('')).join(' '));res.ws=L.map(l=>l.w);return res;}const out=[];String(text||'').split('\n').forEach(p=>{const ws=p.split(/[^\S\u00A0\u202F]+/).filter(Boolean);let line='';ws.forEach(x=>{const t=line?line+' '+x:x;if(ctx.measureText(t).width>w&&line){out.push(line);line=x;}else line=t;});out.push(line);});while(out.length>1&&out[out.length-1]==='')out.pop();return out;}
function fitT(ctx,text,w,maxH,start,min,fam,wt,lh){for(let s=start;s>=min;s-=2){ctx.font=FF(fam,wt,s);const ls=wrapT(ctx,text,w);const ws=ls.ws||ls.map(l=>ctx.measureText(l).width);if(ls.length*s*lh<=maxH&&ws.every(x=>x<=w+0.5)){if(String(text||'').trim())FIT.r=Math.min(FIT.r,s/start);return s;}}if(String(text||'').trim())FIT.r=Math.min(FIT.r,min/start);return min;}
function fitW(ctx,text,w,start,min,fam,wt){let s=start;ctx.font=FF(fam,wt,s);while(s>min&&ctx.measureText(text).width>w){s-=2;ctx.font=FF(fam,wt,s);}FIT.r=Math.min(FIT.r,s/start);return s;}
function rr(ctx,x,y,w,h,r){r=Math.max(0,Math.min(r||0,Math.abs(w)/2,Math.abs(h)/2));ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function rgba(hex,a){let h=String(hex||'#000').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const n=parseInt(h,16)||0;return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';}
const col=(v,st)=>v&&v[0]==='@'?(st[v.slice(1)]||'#000000'):(v||'#000000');
const resFam=(f,st)=>f==='@title'?st.fontTitle:f==='@text'?st.fontText:(f||'Marianne');
const linesOf=v=>String(v||'').split('\n').map(x=>x.trim()).filter(Boolean);
function getBind(c,b,m){if(!b)return '';if(b==='#pager')return m?(m.idx+1)+' / '+m.n:'';if(b==='#num')return m?String(m.idx).padStart(2,'0'):'';const p=b.split('.');let v=c[p[0]];if(p.length>1){v=linesOf(v)[+p[1]]||'';if(p.length>2)v=(v.split('|')[+p[2]]||'').trim();}return v==null?'':String(v);}
const resolveText=(L,c,m)=>L.text!=null?L.text:getBind(c,L.bind,m);
function dims(doc){const f=doc.format==='perso'?[doc.W||1080,doc.H||1080]:doc.format.split('x').map(Number);return f;}
function geo(W,H){const u=Math.min(W,H*1.25)/1080,land=W/H>1.5,story=H/W>1.6;const px=(land?60:80)*u;return {W,H,u,land,story,px,top:story?250:px,bot:story?250:(land?28:44)*u};}
function srcUrl(src,c,st,imgs){if(!src)return null;if(src==='@photo')return c.img&&imgs[c.img]||null;if(src==='@logo')return ASSET[LOGO_OF[st.service]||'logo-gip'];if(src.startsWith('photo:'))return imgs[src.slice(6)]||null;if(src.startsWith('asset:'))return ASSET[src.slice(6)]||null;if(src.startsWith('icon:'))return 'assets/icones/'+src.slice(5)+'.png';return null;}

// Contenu tel qu'il est composé : mots clés détectés dans les titres et citations (mode « auto »), ou balises retirées (« aucun »)
function derive(c,st){const mode=st.relief||'manuel',M=MC();if(!M||mode==='manuel')return c;const o=Object.assign({},c);
 if(mode==='aucun'){for(const k in o)if(typeof o[k]==='string')o[k]=M.sans(o[k]);return o;}
 for(const k of ['titre','citation'])if(typeof o[k]==='string'&&o[k].trim()&&!M.aMarques(o[k]))o[k]=M.baliser(o[k]);return o;}
function mkB(ctx,doc,slide,idx,n,R,k){const [W,H]=dims(doc);const g=geo(W,H);const st=doc.style;let id=0;const L=[];
 const B={g,st,c:derive(slide.c||{},st),L,ctx,W,H,idx,n,R,sc:(st.scale||1)*k,region:null,logoBox:null,
  add(o){if(B.onCard){if(o.fill==='@card')o.fill='@accent';if(o.color==='@cardText')o.color='@accentText';else if(o.color==='@title'||o.color==='@text')o.color='@cardText';}o.id='L'+(++id);if(o.op==null)o.op=1;o.rot=o.rot||0;L.push(o);return o;},
  rect(name,x,y,w,h,fill,o){return B.add(Object.assign({type:'rect',name,x,y,w,h,fill,r:0},o||{}));},
  ell(name,x,y,w,h,fill,o){return B.add(Object.assign({type:'ellipse',name,x,y,w,h,fill},o||{}));},
  img(name,src,x,y,w,h,o){return B.add(Object.assign({type:'image',name,src,x,y,w,h,fit:'cover',clip:'rect',r:0,posX:50,posY:50},o||{}));},
  txt(name,bind,x,y,w,o){const l=Object.assign({type:'text',name,bind,x,y,w,fam:'@text',wt:400,size:32,lh:1.25,ls:0,align:'left',color:'@text',upper:false,it:false},o||{});let t=resolveText(l,B.c,{idx:B.idx,n:B.n});if(l.upper)t=t.toUpperCase();ctx.font=FF(resFam(l.fam,st),l.wt,l.size,l.it);setLS(ctx,l.ls);l.h=Math.max(1,wrapT(ctx,t,l.w).length)*l.size*l.lh;setLS(ctx,0);return B.add(l);},
  fam(t){return resFam(t,st);},
  hText(text,w,fam,wt,size,lh){ctx.font=FF(resFam(fam,st),wt,size);return wrapT(ctx,text,w).length*size*lh;}};
 return B;}
const AL=B=>B.st.align==='center'?'center':'left';
const R0=B=>B.region||{x:B.g.px,w:B.W-2*B.g.px};
function bar(B,y){const {x,w}=R0(B),u=B.g.u,bw=64*u;B.rect('Trait accent',AL(B)==='center'?x+(w-bw)/2:x,y,bw,8*u,'@accent');return y+30*u;}
function kicker(B,y){const {x,w}=R0(B),u=B.g.u;if(!B.c.kicker)return y;const t=B.txt('Surtitre','kicker',x,y,w,{fam:'@text',wt:700,size:(B.g.land?20:26)*u*B.sc,ls:2*u,upper:B.st.kickerUpper!==false,lh:1.3,align:AL(B),color:'@title'});return y+t.h+22*u;}
function pill(B,x,y,bind,center){const u=B.g.u,fs=(B.g.land?20:26)*u*B.sc,ls=2*u,maxT=R0(B).w-44*u;let t=getBind(B.c,bind);if(B.st.kickerUpper!==false)t=t.toUpperCase();B.ctx.font=FF(B.fam('@text'),700,fs);setLS(B.ctx,ls);const lines=wrapT(B.ctx,t,maxT);const tw=Math.min(maxT,Math.max(...lines.map(l=>B.ctx.measureText(l).width)));setLS(B.ctx,0);const ph=lines.length*fs*1.25+24*u,pw=tw+44*u;const px=center?x-pw/2:x;B.rect('Étiquette (fond)',px,y,pw,ph,'@accent',{r:Math.min(ph/2,(fs*1.25+24*u)/2)});B.txt('Étiquette',bind,px+22*u,y+12*u,tw+8*u,{fam:'@text',wt:700,size:fs,lh:1.25,ls,upper:B.st.kickerUpper!==false,color:'@accentText'});return ph;}
function ctaPill(B,bottom,center){const {x,w}=R0(B),u=B.g.u,c=B.c;if(!c.cta)return bottom;const fs=(B.g.land?22:30)*u*B.sc;B.ctx.font=FF(B.fam('@text'),700,fs);const tw=Math.min(B.ctx.measureText(c.cta).width,w-72*u);const nl=wrapT(B.ctx,c.cta,tw+4).length;const ph=nl*fs*1.25+32*u,pw=tw+72*u;const px=center||AL(B)==='center'?x+(w-pw)/2:x;const py=bottom-ph;B.rect('Bouton',px,py,pw,ph,'@card',{r:Math.min(ph/2,40*u)});B.txt('Bouton (texte)','cta',px+36*u,py+16*u,tw+4,{fam:'@text',wt:700,size:fs,lh:1.25,align:'center',color:'@cardText'});return py-34*u;}
function aspect(B,src){const u=srcUrl(src,B.c,B.st,{});const im=u&&B.R&&B.R.peek(u);if(im)return (im.naturalWidth||1)/(im.naturalHeight||1);return src==='asset:rf'?1.143:src==='@logo'&&(LOGO_OF[B.st.service]||'logo-gip')==='logo-gip'?2.41:1.76;}
function logoBlock(B,a){const {g,st,W}=B,u=g.u;if(st.logoPos==='aucun')return a;const hr=st.logoPos==='haut-droite';const zh=(g.land?96:132)*u*(hr?0.8:1)*(st.logoScale||1),zp=zh*0.14,ih=zh-2*zp;const rfw=ih*aspect(B,'asset:rf'),slw=ih*aspect(B,'@logo');const sp=zh*0.5,zw=rfw+slw+sp*2+zp*1.6;const reg=R0(B);let zx,zy;
 if(hr){zx=W-g.px-zw;zy=g.story?g.top:g.px*0.6;}else{zy=a.bottom-zh;zx=st.logoPos==='bas-gauche'?reg.x:B.region?reg.x+(reg.w-zw)/2:(W-zw)/2;}
 B.rect('Bloc-marque',zx,zy,zw,zh,'#FFFFFF',{r:zh/2});B.img('Logo République française','asset:rf',zx+sp,zy+zp,rfw,ih,{fit:'contain'});B.img('Logo du service','@logo',zx+sp+rfw+zp*1.6,zy+zp,slw,ih,{fit:'contain'});B.logoBox={x:zx,y:zy,w:zw,h:zh};
 if(hr)return {top:Math.max(a.top,zy+zh+28*u),bottom:a.bottom};return {top:a.top,bottom:zy-36*u};}
function ctaLine(B,a){const {g,c}=B,u=g.u;if(!c.cta)return a;const {x,w}=R0(B);const t=B.txt('Appel à l’action','cta',x,0,w,{fam:'@text',wt:700,size:(g.land?22:26)*u*B.sc,lh:1.25,align:'center',color:'@title'});t.y=a.bottom-t.h;return {top:a.top,bottom:t.y-28*u};}
function pager(B){const {g,st,W,idx,n}=B,u=g.u;if(n<2||st.pager===false)return;const hr=st.logoPos==='haut-droite';const s=22*u;B.txt('Numérotation','#pager',hr?g.px:W-g.px-200*u,g.story?g.top-56*u:g.px*0.5,200*u,{fam:'@text',wt:700,size:Math.max(s,20),lh:1.2,align:hr?'left':'right',color:'@title',op:0.85});
 if(idx<n-1){const d=64*u;const y=B.logoBox&&!hr?B.logoBox.y+(B.logoBox.h-d)/2:B.H-g.bot-d;B.ell('Flèche (fond)',W-g.px-d,y,d,d,'@accent');B.txt('Flèche',null,W-g.px-d,y+d*0.2,d,{text:'→',fam:'Arial',wt:700,size:d*0.5,lh:1.2,align:'center',color:'@accentText'});}}
function photoShape(B,x,y,w,h){const u=B.g.u,off=16*u,circ=(B.c.forme||'cercle')==='cercle';B.add({type:circ?'ellipse':'rect',name:'Forme décalée',x:x+off,y:y+off,w,h,fill:'@accent',r:circ?0:w*0.12});B.img('Photo','@photo',x,y,w,h,{clip:circ?'circle':'round',r:w*0.12,posX:null,posY:null});}
function quoteBlock(B,x,y,w,bottom,mark){const {g,c}=B,u=g.u;if(mark){const qs=(g.land?120:170)*u;B.txt('Guillemet',null,x,y-qs*0.12,w,{text:'“',fam:'Georgia',wt:700,size:qs,lh:1,color:'@accent'});y+=qs*0.55;}
 const nS=(g.land?26:34)*u*B.sc,rS=(g.land?20:26)*u*B.sc;const bh=(c.auteur?nS*1.3:0)+(c.role?B.hText(c.role,w-22*u,'@text',400,rS,1.3):0);
 const qs2=fitT(B.ctx,c.citation||'',w,bottom-y-bh-36*u,(g.land?52:70)*u*B.sc,22*u,B.fam('@title'),500,1.3);const q=B.txt('Citation','citation',x,y,w,{fam:'@title',wt:500,size:qs2,lh:1.3,it:!!B.st.quoteItalic,color:'@title'});y+=q.h+36*u;
 if(c.auteur){B.rect('Trait auteur',x,y+nS*0.15,6*u,nS,'@accent');const nn=B.txt('Nom','auteur',x+22*u,y,w-22*u,{fam:'@title',wt:700,size:nS,lh:1.3,color:'@title'});y+=nn.h;}
 if(c.role){const r=B.txt('Parcours','role',x+22*u,y,w-22*u,{size:rS,lh:1.3,color:'@text'});y+=r.h;}return y;}
function titleFit(B,name,bind,y,maxH,start,min,o){const {x,w}=R0(B),u=B.g.u;const s=fitT(B.ctx,getBind(B.c,bind),w,maxH,start*u*B.sc,min*u,B.fam('@title'),B.st.wTitle||800,1.08);return B.txt(name,bind,x,y,w,Object.assign({fam:'@title',wt:B.st.wTitle||800,size:s,lh:1.08,align:AL(B),color:'@title'},o||{}));}

function inCard(key,center){return (B,a)=>{const u=B.g.u,reg=R0(B),pad=(B.g.land?40:56)*u;const card=B.rect('Encadré',reg.x,a.top,reg.w,10,'@card',{r:28*u});const i0=B.L.length,st=B.st;B.region={x:reg.x+pad,w:reg.w-2*pad};B.onCard=true;if(center)B.st=Object.assign({},st,{align:'center'});MAINS[key](B,{top:a.top+pad,bottom:a.bottom-pad});B.onCard=false;B.st=st;B.region=null;
 const maxY=Math.max(a.top+pad,...B.L.slice(i0).map(l=>l.y+(l.h||0)));const ch=maxY-a.top+pad;const off=Math.max(0,(a.bottom-a.top-ch)/2);card.h=ch;card.y=a.top+off;for(let i=i0;i<B.L.length;i++)B.L[i].y+=off;return card.y+card.h;};}
const PRE={
 story_b:B=>{B.img('Photo','@photo',0,0,B.W,B.H,{posX:null,posY:null});B.rect('Dégradé',0,0,B.W,B.H,'@overlay');},
 // Diagonale (repris des supports imprimés) : photo coupée en biais par un pan de couleur, liseré d'accent
 annonce_f:B=>{const {g,W,H}=B,u=g.u;B.rect('Fond uni',0,0,W,H,'@bg1',{locked:true});
  if(g.land){const xp=Math.round(W*0.46);B.img('Photo','@photo',xp,0,W-xp,H,{posX:null,posY:null});B.rect('Pan coupé',xp-W*0.14,-H*0.3,W*0.16,H*1.6,'@bg1',{rot:8});B.rect('Liseré',xp+W*0.02-2*u,-H*0.3,12*u,H*1.6,'@accent',{rot:8});B.region={x:g.px,w:xp-W*0.06-g.px*1.4};return;}
  const ih=Math.round(H*(g.story?0.42:0.46));B.img('Photo','@photo',0,0,W,ih,{posX:null,posY:null});B.rect('Pan coupé',-W*0.2,ih-100*u,W*1.4,320*u,'@bg1',{rot:-5});B.rect('Liseré',-W*0.2,ih-114*u,W*1.4,14*u,'@accent',{rot:-5});B.topOverride=ih+(g.story?70:50)*u;},
 // Photo en cercle (repris des supports imprimés) : grand disque qui sort de la page, anneau et pastille d'accent
 offre_d:B=>{const {g,W,H}=B,u=g.u;
  if(g.land){const D=Math.round(H*0.92),x=W-D*0.82,y=(H-D)/2;B.ell('Anneau',x-26*u,y-26*u,D+52*u,D+52*u,'none',{stroke:'@accent',sw:10*u});B.img('Photo','@photo',x,y,D,D,{clip:'circle',posX:null,posY:null});B.ell('Pastille',x-10*u,y+D*0.72,70*u,70*u,'@accent');B.region={x:g.px,w:x-g.px*2.2};return;}
  const D=Math.round(Math.min(W*0.74,H*(g.story?0.42:0.52))),x=W-D*0.8,y=-D*0.2;B.ell('Anneau',x-28*u,y-28*u,D+56*u,D+56*u,'none',{stroke:'@accent',sw:12*u});B.img('Photo','@photo',x,y,D,D,{clip:'circle',posX:null,posY:null});B.ell('Pastille',x+D*0.02,y+D*0.78,84*u,84*u,'@accent');B.topOverride=Math.max(g.story?g.top:g.px,y+D+(g.story?60:40)*u);},
 annonce_c:B=>PRE.offre_b(B),contenu_b:B=>PRE.offre_b(B),
 offre_b:B=>{const {g,W,H}=B,u=g.u,m=B.c.pmode||'haut';
  if(m==='fond'){B.img('Photo','@photo',0,0,W,H,{posX:null,posY:null});B.rect('Dégradé',0,0,W,H,'@overlay');B.topOverride=Math.round(H*(g.land?0.34:g.story?0.46:0.42));return;}
  if(m==='cote'){const iw=Math.round(W*(g.land?0.44:0.42));B.img('Photo','@photo',0,0,iw,H,{posX:null,posY:null});B.region={x:iw+g.px*0.8,w:W-iw-g.px*1.8};return;}
  if(m==='cadre'){if(g.land){const iw=Math.round(W*0.4);B.img('Photo','@photo',g.px,g.px,iw,H-2*g.px,{posX:null,posY:null,clip:'round',r:28*u});B.region={x:g.px+iw+g.px,w:W-iw-3*g.px};}else{const t0=g.story?g.top:g.px,ih=Math.round(H*0.36);B.img('Photo','@photo',g.px,t0,W-2*g.px,ih,{posX:null,posY:null,clip:'round',r:28*u});B.topOverride=t0+ih+g.px*0.6;}return;}
  if(g.land){const iw=Math.round(W*0.46);B.img('Photo','@photo',0,0,iw,H,{posX:null,posY:null});B.region={x:iw+g.px,w:W-iw-2*g.px};}else{const ih=Math.round(H*0.44);B.img('Photo','@photo',0,0,W,ih,{posX:null,posY:null});B.topOverride=ih+g.px*0.7;}}};const MAINS={
 annonce_a(B,a){const {g,W,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=bar(B,a.top);y=kicker(B,y);let bottom=a.bottom;
  if(c.info){const fs=(g.land?24:32)*u*B.sc;B.ctx.font=FF(B.fam('@text'),700,fs);const ls=wrapT(B.ctx,c.info,w-44*u);const tw=Math.max(...ls.map(l=>B.ctx.measureText(l).width));const bh=ls.length*fs*1.25+26*u,bw=tw+44*u,bx=al==='center'?x+(w-bw)/2:x;B.rect('Bandeau (fond)',bx,bottom-bh,bw,bh,'@accent',{r:8*u});B.txt('Bandeau','info',bx+22*u,bottom-bh+13*u,tw+4,{fam:'@text',wt:700,size:fs,lh:1.25,color:'@accentText'});bottom-=bh+30*u;}
  const subS=(g.land?26:38)*u*B.sc;const subH=c.sous?B.hText(c.sous,w,'@text',500,subS,1.3)+24*u:0;
  const t=titleFit(B,'Titre','titre',y,bottom-y-subH,g.story?128:g.land?92:116,28);y+=t.h+24*u;
  if(c.sous){const s=B.txt('Sous-titre','sous',x,y,w,{wt:500,size:subS,lh:1.3,align:al});y+=s.h;}return y;},
 annonce_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=bar(B,a.top);y=kicker(B,y);const ns=fitW(B.ctx,c.chiffre||'00',w,(g.land?220:330)*u*B.sc,60*u,B.fam('@title'),800);B.txt('Chiffre','chiffre',x,y,w,{fam:'@title',wt:800,size:ns,lh:1,align:al,color:'@accent'});y+=ns+16*u;
  const subS=(g.land?24:34)*u*B.sc;const subH=c.sous?B.hText(c.sous,w,'@text',400,subS,1.3)+20*u:0;const s=fitT(B.ctx,c.titre||'',w,a.bottom-y-subH,(g.land?46:64)*u*B.sc,22*u,B.fam('@title'),700,1.15);const t=B.txt('Légende','titre',x,y,w,{fam:'@title',wt:700,size:s,lh:1.15,align:al,color:'@title'});y+=t.h+20*u;
  if(c.sous){const ss=B.txt('Précision','sous',x,y,w,{size:subS,lh:1.3,align:al});y+=ss.h;}return y;},
 forum_a(B,a){const {g,W,c}=B,u=g.u,{x,w}=R0(B),wt=B.st.wTitle||800,fam=B.fam('@title');let y=a.top+8*u;
  let s=fitT(B.ctx,c.titre||'',w,(a.bottom-a.top)*0.28,(g.land?80:104)*u*B.sc,28*u,fam,wt,1.1);
  if(c.ligne1){s=Math.min(s,fitW(B.ctx,c.ligne1,w*0.9,s,28*u,fam,wt));B.ctx.font=FF(fam,wt,s);const hw=B.ctx.measureText(c.ligne1).width+44*u,hh=s*1.2;B.rect('Surlignage',x+(w-hw)/2,y,hw,hh,'@accent');B.txt('Titre ligne 1','ligne1',x,y+hh*0.06,w,{fam:'@title',wt,size:s,lh:1.1,align:'center',color:'@title'});y+=hh+6*u;}
  const t=B.txt('Titre','titre',x,y,w,{fam:'@title',wt,size:s,lh:1.1,align:'center',color:'@title'});y+=t.h+(g.land?28:48)*u;
  if(c.sous){const ss=(g.land?30:44)*u*B.sc;const so=B.txt('Annonce','sous',x,y,w,{fam:'@title',wt:700,size:ss,lh:1.2,align:'right',color:'@title'});y+=so.h+8*u;B.ctx.font=FF(fam,700,ss);const lw=Math.max(...wrapT(B.ctx,c.sous,w).map(l=>B.ctx.measureText(l).width));const bw=Math.min(w,lw*0.8+40*u);B.rect('Soulignement',x+w-bw,y,bw,12*u,'@accent');y+=12*u+(g.land?22:40)*u;}
  if(c.label){const lb=B.txt('Introduction des dates','label',x,y,w,{size:(g.land?26:36)*u*B.sc,lh:1.2,color:'@title'});y+=lb.h+18*u;}
  const ds=linesOf(c.dates);if(ds.length){const fs=(g.land?28:40)*u*B.sc,pad=24*u,lh=1.3,cw=w*0.88,cx=x+(w-cw)/2;const hs=ds.map(d=>B.hText(d,cw-2*pad,'@title',700,fs,lh));const ch=hs.reduce((p,v)=>p+v,0)+2*pad;B.rect('Carte des dates',cx,y,cw,ch,'@card',{r:24*u});let yy=y+pad;ds.forEach((d,i)=>{B.txt('Date '+(i+1),'dates.'+i,cx+pad,yy,cw-2*pad,{fam:'@title',wt:700,size:fs,lh,align:'center',color:i%2?'@cardText':'@accent'});yy+=hs[i];});y+=ch;}
  return y;},
 forum_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);let y=bar(B,a.top);y=kicker(B,y);const rows=linesOf(c.dates);const fs=(g.land?24:32)*u*B.sc,rh=fs*1.25+30*u,gap=(g.land?12:18)*u;const listH=rows.length*(rh+gap);
  const t=titleFit(B,'Titre','titre',y,a.bottom-y-listH-30*u,g.land?72:96,26);y+=t.h+(g.land?26:40)*u;
  B.ctx.font=FF(B.fam('@text'),700,fs);const chipW=Math.max(140*u,...rows.map(r=>B.ctx.measureText((r.split('|')[0]||'').trim()).width))+40*u;
  rows.forEach((r,i)=>{B.rect('Date '+(i+1)+' (fond)',x,y,chipW,rh,'@accent',{r:10*u});B.txt('Date '+(i+1),'dates.'+i+'.0',x,y+15*u,chipW,{fam:'@text',wt:700,size:fs,lh:1.25,align:'center',color:'@accentText'});B.txt('Lieu '+(i+1),'dates.'+i+'.1',x+chipW+24*u,y+15*u,w-chipW-24*u,{fam:'@text',wt:500,size:fs,lh:1.25,color:'@title'});y+=rh+gap;});return y;},
 story_a(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);
  if(g.land){const S=Math.min(a.bottom-a.top,B.W*0.34);photoShape(B,x,a.top+((a.bottom-a.top)-S)/2,S,S);const x1=x+S+64*u;return quoteBlock(B,x1,a.top,B.W-g.px-x1,a.bottom,true);}
  const S=Math.min(w*0.46,(a.bottom-a.top)*0.36);photoShape(B,x,a.top,S,S);const qs=S*0.8;B.txt('Guillemet',null,x+S+56*u,a.top-qs*0.1,w-S-56*u,{text:'“',fam:'Georgia',wt:700,size:qs,lh:1,color:'@accent'});
  if(c.kicker){const kw=w-S-60*u,ks=24*u*B.sc;const kh=B.hText(B.st.kickerUpper!==false?c.kicker.toUpperCase():c.kicker,kw,'@text',700,ks,1.2);B.txt('Surtitre','kicker',x+S+60*u,a.top+Math.max(qs*0.8,S-kh),kw,{wt:700,size:ks,ls:2*u,upper:B.st.kickerUpper!==false,lh:1.2,color:'@title'});}
  return quoteBlock(B,x,a.top+S+(g.story?60:48)*u,w,a.bottom,false);},
 story_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);const nS=(g.land?26:34)*u*B.sc,rS=(g.land?20:26)*u*B.sc;const qs=fitT(B.ctx,c.citation||'',w,(a.bottom-a.top)*(g.land?0.5:0.4),(g.land?50:68)*u*B.sc,22*u,B.fam('@title'),700,1.25);const qh=B.hText(c.citation||'',w,'@title',700,qs,1.25);
  const kh=c.kicker?(g.land?20:26)*u*B.sc*1.25+24*u+24*u:0;const rh=c.role?B.hText(c.role,w,'@text',400,rS,1.3):0;let y=a.bottom-(kh+qh+28*u+(c.auteur?nS*1.3:0)+rh);
  if(c.kicker){const ph=pill(B,x,y,'kicker');y+=ph+24*u;}const q=B.txt('Citation','citation',x,y,w,{fam:'@title',wt:700,size:qs,lh:1.25,it:!!B.st.quoteItalic,color:'@title'});y+=q.h+28*u;
  if(c.auteur){const nn=B.txt('Nom','auteur',x,y,w,{fam:'@title',wt:700,size:nS,lh:1.3,color:'@accent'});y+=nn.h;}if(c.role){const r=B.txt('Parcours','role',x,y,w,{size:rS,lh:1.3,color:'@title'});y+=r.h;}return y;},
 offre_a(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);let y=bar(B,a.top);y=kicker(B,y);const items=linesOf(c.items);const d=(g.land?56:76)*u*B.sc,fs=(g.land?24:34)*u*B.sc,gap=(g.land?14:24)*u,tw=w-d-24*u;const ih=items.map(t=>Math.max(d,B.hText(t,tw,'@text',500,fs,1.25)));const listH=ih.reduce((p,v)=>p+v+gap,0);
  const bottom=ctaPill(B,a.bottom),cut=a.bottom-bottom;const t=titleFit(B,'Accroche','titre',y,bottom-y-listH-30*u,g.land?60:84,24);y+=t.h+(g.land?22:36)*u;
  items.forEach((it,i)=>{const cy=y+(ih[i]-d)/2;B.ell('Pastille '+(i+1),x,cy,d,d,'@accent');B.img('Icône '+(i+1),'icon:'+(c['icon'+i]||ICONS_DEF[i%ICONS_DEF.length]),x+d*0.25,cy+d*0.25,d*0.5,d*0.5,{fit:'contain',tint:'@accentText'});const th=B.hText(it,tw,'@text',500,fs,1.25);B.txt('Point fort '+(i+1),'items.'+i,x+d+24*u,y+(ih[i]-th)/2,tw,{wt:500,size:fs,lh:1.25,color:'@title'});y+=ih[i]+gap;});return y-gap+cut;},
 offre_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=bar(B,B.topOverride||a.top);y=kicker(B,y);const bottom=ctaPill(B,a.bottom),cut=a.bottom-bottom;const subS=(g.land?24:34)*u*B.sc;const subH=c.sous?B.hText(c.sous,w,'@text',500,subS,1.3)+22*u:0;
  const t=titleFit(B,'Titre','titre',y,bottom-y-subH,g.land?60:80,24);y+=t.h+22*u;if(c.sous){const s=B.txt('Description','sous',x,y,w,{wt:500,size:subS,lh:1.3,align:al});y+=s.h;}return y+cut;},
 peda_a(B,a){const {g,W,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=a.top;const qw=(g.land?280:400)*u;B.txt('Point d’interrogation',null,W-g.px-qw,a.top-(g.land?30:50)*u,qw,{text:'?',fam:'@title',wt:800,size:(g.land?320:460)*u,lh:1,align:'right',color:'@title',op:0.12});
  if(c.kicker){const ph=pill(B,al==='center'?x+w/2:x,y,'kicker',al==='center');y+=ph+(g.land?24:36)*u;}let bottom=a.bottom;
  if(c.sous){const fs=(g.land?24:34)*u*B.sc,pad=(g.land?26:40)*u;const th=B.hText(c.sous,w-2*pad,'@text',500,fs,1.35);const ch=th+2*pad;B.rect('Carte réponse',x,bottom-ch,w,ch,'@card',{r:20*u});B.txt('Réponse','sous',x+pad,bottom-ch+pad,w-2*pad,{wt:500,size:fs,lh:1.35,align:al,color:'@cardText'});bottom-=ch+36*u;}
  const t=titleFit(B,'Question','titre',y,bottom-y,g.land?72:100,26);return y+t.h;},
 peda_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);let y=bar(B,a.top);y=kicker(B,y);const items=linesOf(c.items);const d=(g.land?52:68)*u*B.sc,fs=(g.land?24:32)*u*B.sc,gap=(g.land?16:30)*u,tw=w-d-28*u;const ih=items.map(t=>Math.max(d,B.hText(t,tw,'@text',500,fs,1.3)));const listH=ih.reduce((p,v)=>p+v+gap,0);
  const t=titleFit(B,'Titre','titre',y,a.bottom-y-listH-30*u,g.land?64:88,24);y+=t.h+(g.land?24:40)*u;const cys=[];let yy=y;ih.forEach(h=>{cys.push(yy+(h-d)/2);yy+=h+gap;});
  if(items.length>1)B.rect('Ligne de liaison',x+d/2-2*u,cys[0]+d/2,4*u,cys[cys.length-1]-cys[0],'@accent',{op:0.55});
  items.forEach((it,i)=>{B.ell('Cercle '+(i+1),x,cys[i],d,d,'@accent');B.txt('Numéro '+(i+1),null,x,cys[i]+d*0.2,d,{text:String(i+1),fam:'@title',wt:800,size:d*0.5,lh:1.2,align:'center',color:'@accentText'});const th=B.hText(it,tw,'@text',500,fs,1.3);B.txt('Étape '+(i+1),'items.'+i,x+d+28*u,y+(ih[i]-th)/2,tw,{wt:500,size:fs,lh:1.3,color:'@title'});y+=ih[i]+gap;});return y;},
 contenu_a(B,a){const {g,c,idx}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=a.top;const ns=(g.land?150:220)*u*B.sc;B.txt('Numéro','#num',x,y-ns*0.06,w,{fam:'@title',wt:800,size:ns,lh:1,align:al,color:'@accent'});y+=ns*0.94+10*u;y=kicker(B,y);
  const subS=(g.land?24:34)*u*B.sc;const subH=c.sous?B.hText(c.sous,w,'@text',400,subS,1.35)+24*u:0;const t=titleFit(B,'Titre','titre',y,a.bottom-y-subH,g.land?64:84,24);y+=t.h+24*u;if(c.sous){const s=B.txt('Texte','sous',x,y,w,{size:subS,lh:1.35,align:al});y+=s.h;}return y;},
 annonce_c(B,a){return MAINS.annonce_a(B,{top:B.topOverride||a.top,bottom:a.bottom});},
 annonce_d(B,a){return inCard('annonce_a',true)(B,a);},
 offre_c(B,a){return inCard('offre_a',false)(B,a);},
 contenu_c(B,a){return MAINS.offre_a(B,a);},
 contenu_b(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=bar(B,B.topOverride||a.top);y=kicker(B,y);const subS=(g.land?24:34)*u*B.sc;const subH=c.sous?B.hText(c.sous,w,'@text',400,subS,1.35)+24*u:0;const t=titleFit(B,'Titre','titre',y,a.bottom-y-subH,g.land?60:80,24);y+=t.h+24*u;if(c.sous){const s=B.txt('Texte','sous',x,y,w,{size:subS,lh:1.35,align:al});y+=s.h;}return y;},
 forum_c(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);let y=bar(B,a.top);y=kicker(B,y);const S=Math.min((g.land?190:250)*u,(a.bottom-y)*(g.land?0.9:0.4));B.rect('Bloc date',x,y,S,S,'@accent',{r:24*u});const js=S*0.46;B.txt('Jour','jour',x,y+S*0.13,S,{fam:'@title',wt:800,size:js,lh:1,align:'center',color:'@accentText'});B.txt('Mois','mois',x,y+S*0.13+js*1.04,S,{fam:'@text',wt:700,size:S*0.15,lh:1.1,align:'center',upper:true,ls:2*u,color:'@accentText'});
  const tx=g.land?x+S+48*u:x,tw=g.land?w-S-48*u:w;let ty=g.land?y:y+S+40*u;const subS=(g.land?26:36)*u*B.sc;const sh=c.sous?B.hText(c.sous,tw,'@text',700,subS,1.3)+16*u:0,ih=c.info?B.hText(c.info,tw,'@text',500,subS*0.9,1.3)+10*u:0;
  const s=fitT(B.ctx,c.titre||'',tw,a.bottom-ty-sh-ih-24*u,(g.land?64:88)*u*B.sc,24*u,B.fam('@title'),B.st.wTitle||800,1.08);const t=B.txt('Titre','titre',tx,ty,tw,{fam:'@title',wt:B.st.wTitle||800,size:s,lh:1.08,color:'@title'});ty+=t.h+24*u;
  if(c.sous){const l=B.txt('Lieu','sous',tx,ty,tw,{wt:700,size:subS,lh:1.3,color:'@title'});ty+=l.h+16*u;}if(c.info){const l=B.txt('Horaires','info',tx,ty,tw,{wt:500,size:subS*0.9,lh:1.3});ty+=l.h;}return Math.max(ty,y+S);},
 story_c(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);const qs=(g.land?130:190)*u;let y=a.top;if(c.kicker){const ph=pill(B,x+w/2,y,'kicker',true);y+=ph+30*u;}B.txt('Guillemet',null,x,y-qs*0.1,w,{text:'“',fam:'Georgia',wt:700,size:qs,lh:1,align:'center',color:'@accent'});y+=qs*0.6;
  const nS=(g.land?26:34)*u*B.sc,rS=(g.land?20:26)*u*B.sc;const bh=(c.auteur?nS*1.3:0)+(c.role?B.hText(c.role,w,'@text',400,rS,1.3):0)+40*u;const s=fitT(B.ctx,c.citation||'',w,a.bottom-y-bh,(g.land?52:72)*u*B.sc,22*u,B.fam('@title'),600,1.3);const q=B.txt('Citation','citation',x,y,w,{fam:'@title',wt:600,size:s,lh:1.3,align:'center',it:!!B.st.quoteItalic,color:'@title'});y+=q.h+40*u;
  if(c.auteur){B.rect('Trait',x+w/2-32*u,y-22*u,64*u,6*u,'@accent');const nn=B.txt('Nom','auteur',x,y,w,{fam:'@title',wt:700,size:nS,lh:1.3,align:'center',color:'@title'});y+=nn.h;}if(c.role){const r=B.txt('Parcours','role',x,y,w,{size:rS,lh:1.3,align:'center'});y+=r.h;}return y;},
 peda_c(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=a.top;if(c.kicker){const ph=pill(B,al==='center'?x+w/2:x,y,'kicker',al==='center');y+=ph+(g.land?24:36)*u;}let bottom=a.bottom;
  if(c.sous){const fs=(g.land?24:34)*u*B.sc,pad=(g.land?26:40)*u;const th=B.hText(c.sous,w-2*pad,'@text',500,fs,1.35);const ch=th+2*pad;B.rect('Carte explication',x,bottom-ch,w,ch,'@card',{r:20*u});B.txt('Explication','sous',x+pad,bottom-ch+pad,w-2*pad,{wt:500,size:fs,lh:1.35,align:al,color:'@cardText'});bottom-=ch+30*u;}
  if(c.verdict){const vs=(g.land?40:58)*u*B.sc;B.ctx.font=FF(B.fam('@title'),800,vs);const vw=B.ctx.measureText(String(c.verdict).toUpperCase()).width+64*u,vh=vs*1.25+20*u,vx=al==='center'?x+(w-vw)/2:x;B.rect('Verdict (fond)',vx,bottom-vh,vw,vh,'@accent',{r:vh/2});B.txt('Verdict','verdict',vx,bottom-vh+10*u,vw,{fam:'@title',wt:800,size:vs,lh:1.25,align:'center',upper:true,color:'@accentText'});bottom-=vh+30*u;}
  const t=titleFit(B,'Affirmation','titre',y,bottom-y,g.land?64:88,24);return y+t.h;},
 // Grand titre (repris de « Typo » des supports imprimés) : titre très grand, filet d'accent, phrase d'appui en couleur
 annonce_e(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B);let y=a.top;if(c.kicker){const ph=pill(B,al==='center'?x+w/2:x,y,'kicker',al==='center');y+=ph+(g.land?28:44)*u;}
  const subS=(g.land?30:44)*u*B.sc,gap=62*u,subH=c.sous?B.hText(c.sous,w,'@title',700,subS,1.2):0;const bottom=ctaPill(B,a.bottom,al==='center'),cut=a.bottom-bottom;
  const t=titleFit(B,'Titre','titre',y,bottom-y-gap-subH,g.story?180:g.land?124:156,30,{lh:1.02});y+=t.h+24*u;B.rect('Filet accent',al==='center'?x+(w-120*u)/2:x,y,120*u,10*u,'@accent');y+=38*u;
  if(c.sous){const s=B.txt('Phrase d’appui','sous',x,y,w,{fam:'@title',wt:700,size:subS,lh:1.2,align:al,color:'@accent'});y+=s.h;}return y+cut;},
 annonce_f(B,a){return MAINS.annonce_a(B,{top:B.topOverride||a.top,bottom:a.bottom});},
 offre_d(B,a){return MAINS.offre_b(B,a);},
 // Chiffres clés en cartes (repris des supports imprimés) : « valeur | libellé », un par ligne, quatre au plus
 annonce_g(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B),al=AL(B),i0=B.L.length;let y=bar(B,a.top);y=kicker(B,y);const bottom=ctaPill(B,a.bottom,al==='center'),cut=a.bottom-bottom;
  const rows=linesOf(c.chiffres).slice(0,4).map(r=>{const i=r.indexOf('|');return i<0?[r,'']:[r.slice(0,i).trim(),r.slice(i+1).trim()];});const n=rows.length;
  const cols=n?(g.land?n:B.H/B.W>1.15?(n===3?1:Math.min(2,n)):(n<=3?n:2)):1,nl=Math.ceil(n/cols),gap=(g.land?18:24)*u,cw=(w-gap*(cols-1))/cols,pad=(g.land?22:30)*u;
  const fs0=(g.land?84:(cols===1?110:120))*u*B.sc,ls=(g.land?22:30)*u*B.sc;const r0=FIT.r,fsz=rows.map(r=>fitW(B.ctx,r[0]||'0',cw-2*pad,fs0,36*u,B.fam('@title'),800));FIT.r=r0;/* les chiffres suivent la largeur des cartes, sans freiner l’agrandissement */const fs=Math.min(fs0,...fsz);
  const lh=rows.map(r=>r[1]?B.hText(r[1],cw-2*pad,'@text',600,ls,1.2):0),chs=[];for(let i=0;i<nl;i++)chs.push(2*pad+fs+(Math.max(0,...lh.slice(i*cols,i*cols+cols))?12*u+Math.max(...lh.slice(i*cols,i*cols+cols)):0));
  const gridH=chs.reduce((p,v)=>p+v,0)+gap*Math.max(0,nl-1);const t=titleFit(B,'Titre','titre',y,bottom-y-gridH-(g.land?30:44)*u,g.land?64:88,24);y+=t.h+(g.land?30:44)*u;
  rows.forEach((r,i)=>{const ci=i%cols,li=Math.floor(i/cols),cx=x+ci*(cw+gap),cy=y+chs.slice(0,li).reduce((p,v)=>p+v+gap,0);const cent=cols>1||al==='center';
   B.rect('Carte '+(i+1),cx,cy,cw,chs[li],'@card',{r:24*u});B.txt('Chiffre '+(i+1),'chiffres.'+i+'.0',cx+pad,cy+pad,cw-2*pad,{fam:'@title',wt:800,size:fs,lh:1,align:cent?'center':'left',color:'@accent'});
   if(r[1])B.txt('Libellé '+(i+1),'chiffres.'+i+'.1',cx+pad,cy+pad+fs+12*u,cw-2*pad,{wt:600,size:ls,lh:1.2,align:cent?'center':'left',color:'@cardText'});});
  const libre=bottom-(y+gridH);if(libre>0)for(let i=i0;i<B.L.length;i++)B.L[i].y+=libre/2;   // bloc centré dans la hauteur disponible
  return y+gridH+Math.max(0,libre/2)+cut;},
 fin_a(B,a){const {g,c}=B,u=g.u,{x,w}=R0(B);const subS=(g.land?26:36)*u*B.sc;const s=fitT(B.ctx,c.titre||'',w,(a.bottom-a.top)*0.4,(g.land?72:96)*u*B.sc,26*u,B.fam('@title'),B.st.wTitle||800,1.08);const th=B.hText(c.titre||'',w,'@title',B.st.wTitle||800,s,1.08);const sh=c.sous?B.hText(c.sous,w,'@text',500,subS,1.3)+28*u:0;
  const fs=(g.land?22:30)*u*B.sc;let ph=0;if(c.cta){B.ctx.font=FF(B.fam('@text'),700,fs);const ctw=Math.min(B.ctx.measureText(c.cta).width,w-72*u);ph=wrapT(B.ctx,c.cta,ctw+4).length*fs*1.25+32*u+40*u;}const tot=64*u+th+28*u+sh+ph;let y=a.top+Math.max(0,(a.bottom-a.top-tot)/2);
  B.rect('Trait accent',x+(w-64*u)/2,y,64*u,8*u,'@accent');y+=36*u;B.txt('Titre','titre',x,y,w,{fam:'@title',wt:B.st.wTitle||800,size:s,lh:1.08,align:'center',color:'@title'});y+=th+28*u;
  if(c.sous){B.txt('Texte','sous',x,y,w,{wt:500,size:subS,lh:1.3,align:'center'});y+=sh;}if(c.cta){ctaPill(B,y+ph-40*u,true);y+=ph;}return y;}};

function genLayers(ctx,doc,slide,idx,n,R){const key=slide.type+'_'+slide.variant;const main=MAINS[key]||MAINS.annonce_a,pre=PRE[key];const own=OWN_CTA.includes(slide.type);let res=[];
 // Taille des textes : la plus grande qui tient. Au-dessus de 100 %, tout grandit ensemble tant qu'aucun texte ajusté
 // (titre, citation, chiffre) n'est réduit de plus de 14 % : la place laissée libre par un élément absent profite aux autres.
 const ks=doc.style.remplir===false?[1,.92,.84,.76,.68,.6]:[1.5,1.4,1.3,1.2,1.1,1,.92,.84,.76,.68,.6];
 for(const k of ks){FIT.r=1;const B=mkB(ctx,doc,slide,idx,n,R,k);B.rect('Fond',0,0,B.W,B.H,'@bg',{locked:true});if(doc.style.motif)B.img('Motif de lignes','asset:fond',0,0,B.W,B.H,{posY:100,locked:true});if(doc.style.deco&&doc.style.deco!=='aucun')B.add({type:'deco',name:'Décor',kind:doc.style.deco,x:0,y:0,w:B.W,h:B.H,locked:true});if(pre)pre(B);let a={top:B.g.top,bottom:B.H-B.g.bot};a=logoBlock(B,a);if(!own)a=ctaLine(B,a);const maxY=main(B,a);pager(B);res=B.L;if(maxY<=a.bottom+2*B.g.u&&(k<=1||FIT.r>=0.86))break;}
 return res;}
function gradFor(ctx,x,y,w,h,c1,c2,ang){const r=(ang==null?180:ang)*Math.PI/180,vx=Math.sin(r),vy=-Math.cos(r),hl=(Math.abs(w*vx)+Math.abs(h*vy))/2,cx=x+w/2,cy=y+h/2;const g=ctx.createLinearGradient(cx-vx*hl,cy-vy*hl,cx+vx*hl,cy+vy*hl);g.addColorStop(0,c1);g.addColorStop(1,c2);return g;}
function drawDeco(ctx,L,st){const W=L.w,H=L.h,u=Math.min(W,H*1.25)/1080,t=st.title,a=st.accent,P=Math.PI*2;ctx.save();
 if(L.kind==='ronds'){ctx.fillStyle=rgba(t,.07);ctx.beginPath();ctx.arc(W*1.02,H*0.06,W*0.36,0,P);ctx.fill();ctx.beginPath();ctx.arc(-W*0.08,H*0.84,W*0.22,0,P);ctx.fill();ctx.strokeStyle=rgba(a,.6);ctx.lineWidth=10*u;ctx.beginPath();ctx.arc(W*0.94,H*0.12,W*0.15,0,P);ctx.stroke();}
 else if(L.kind==='vagues'){const w=(y0,amp,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,y0);ctx.bezierCurveTo(W*0.3,y0-amp,W*0.62,y0+amp,W,y0-amp*0.4);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();};w(H*0.7,90*u,rgba(t,.07));w(H*0.8,70*u,rgba(a,.24));}
 else if(L.kind==='formes'){const sq=(cx,cy,z,r,c)=>{ctx.save();ctx.translate(cx,cy);ctx.rotate(r);ctx.fillStyle=c;rr(ctx,-z/2,-z/2,z,z,z*0.18);ctx.fill();ctx.restore();};sq(W*0.96,H*0.07,W*0.34,0.5,rgba(t,.07));sq(W*0.04,H*0.93,W*0.26,0.3,rgba(a,.26));sq(W*0.88,H*0.27,W*0.06,0.7,rgba(a,.65));}
 else if(L.kind==='points'){const g=26*u,r=4*u,top=H/W>1.6?230:50*u;ctx.fillStyle=rgba(t,.3);for(let i=0;i<7;i++)for(let j=0;j<7;j++){ctx.beginPath();ctx.arc(W-50*u-i*g,top+j*g,r,0,P);ctx.fill();}ctx.fillStyle=rgba(a,.55);for(let i=0;i<5;i++)for(let j=0;j<5;j++){ctx.beginPath();ctx.arc(40*u+i*g,H*0.8+j*g-(H/W>1.6?220:0),r,0,P);ctx.fill();}}
 else if(L.kind==='halo'){const g=ctx.createRadialGradient(W*0.9,H*0.1,0,W*0.9,H*0.1,W*0.8);g.addColorStop(0,rgba(a,.5));g.addColorStop(1,rgba(a,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
 ctx.restore();}
function drawLayers(ctx,doc,slide,layers,R,meta){const st=doc.style,c=derive(slide.c||{},st);const [W,H]=dims(doc);ctx.clearRect(0,0,W,H);const boxes={};
 layers.forEach(L=>{if(L.hidden)return;ctx.save();ctx.globalAlpha=L.op==null?1:+L.op;const hh=L.type==='text'?(L.h||0):L.h;if(L.rot){const cx=L.x+L.w/2,cy=L.y+hh/2;ctx.translate(cx,cy);ctx.rotate(L.rot*Math.PI/180);ctx.translate(-cx,-cy);}
  if(L.type==='rect'||L.type==='ellipse'){let f;if(L.fill==='@bg')f=st.bgType==='grad'?gradFor(ctx,L.x,L.y,L.w,L.h,st.bg1,st.bg2,st.angle):st.bg1;else if(L.fill==='@overlay'){f=ctx.createLinearGradient(0,L.y+L.h*0.2,0,L.y+L.h);f.addColorStop(0,rgba(st.bg1,0));f.addColorStop(0.55,rgba(st.bg1,0.78));f.addColorStop(1,rgba(st.bg1,0.96));}else if(L.grad)f=gradFor(ctx,L.x,L.y,L.w,L.h,col(L.fill,st),col(L.fill2||'@bg2',st),L.angle);else f=col(L.fill,st);
   if(L.type==='ellipse'){ctx.beginPath();ctx.ellipse(L.x+L.w/2,L.y+L.h/2,Math.abs(L.w/2),Math.abs(L.h/2),0,0,Math.PI*2);}else rr(ctx,L.x,L.y,L.w,L.h,L.r);
   if(L.fill!=='none'){ctx.fillStyle=f;ctx.fill();}if(L.stroke&&+L.sw){ctx.strokeStyle=col(L.stroke,st);ctx.lineWidth=+L.sw;ctx.stroke();}}
  else if(L.type==='image'){const url=srcUrl(L.src,c,st,R.imgs);const im=url?(L.tint?R.tint(url,col(L.tint,st)):R.img(url)):null;ctx.save();if(L.clip==='circle'){ctx.beginPath();ctx.ellipse(L.x+L.w/2,L.y+L.h/2,Math.abs(L.w/2),Math.abs(L.h/2),0,0,Math.PI*2);}else rr(ctx,L.x,L.y,L.w,L.h,L.clip==='round'?L.r:0);ctx.clip();
   if(im){const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;const s=L.fit==='contain'?Math.min(L.w/iw,L.h/ih):Math.max(L.w/iw,L.h/ih)*(L.src==='@photo'?Math.max(1,+c.imgZoom||1):Math.max(0.1,+L.zoom||1));const dw=iw*s,dh=ih*s;const px=L.posX==null?(c.imgX==null?50:+c.imgX):+L.posX,py=L.posY==null?(c.imgPos==null?50:+c.imgPos):+L.posY;ctx.drawImage(im,L.x+(L.w-dw)*px/100,L.y+(L.h-dh)*py/100,dw,dh);}
   else if(L.src==='@photo'||String(L.src).startsWith('photo:')){ctx.fillStyle='#DCE1EE';ctx.fillRect(L.x,L.y,L.w,L.h);ctx.fillStyle='#5A5E67';ctx.font=FF('Marianne',700,Math.max(16,Math.min(L.w,L.h)*0.06));ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Ajoutez une photo',L.x+L.w/2,L.y+L.h/2);ctx.textAlign='left';}
   ctx.restore();}
  else if(L.type==='deco')drawDeco(ctx,L,st);
  else if(L.type==='text'&&hasMk(L.text!=null?L.text:resolveText(L,c,meta))){let t=resolveText(L,c,meta);if(L.upper)t=t.toUpperCase();ctx.font=FF(resFam(L.fam,st),L.wt,L.size,L.it);setLS(ctx,L.ls);ctx.textBaseline='top';ctx.textAlign='left';
   const base=col(L.color,st),acc=st.reliefCouleur&&!/accent|card/i.test(String(L.color))?col('@accent',st):null;const RL=richLines(ctx,t,L.w),lh=L.size*L.lh;
   RL.forEach((ln,i)=>{let x=L.align==='center'?L.x+(L.w-ln.w)/2:L.align==='right'?L.x+L.w-ln.w:L.x;const y=L.y+i*lh+(lh-L.size)/2;ln.ws.forEach((wd,j)=>{if(j)x+=RL.spw;wd.segs.forEach(g=>{ctx.font=g.f;ctx.fillStyle=g.b&&acc?acc:base;ctx.fillText(g.t,x,y);x+=g.w;});});});
   setLS(ctx,0);L.h=Math.max(1,RL.length)*lh;}
  else if(L.type==='text'){let t=resolveText(L,c,meta);if(L.upper)t=t.toUpperCase();ctx.font=FF(resFam(L.fam,st),L.wt,L.size,L.it);setLS(ctx,L.ls);const ls=wrapT(ctx,t,L.w);ctx.fillStyle=col(L.color,st);ctx.textBaseline='top';ctx.textAlign=L.align||'left';const ax=L.align==='center'?L.x+L.w/2:L.align==='right'?L.x+L.w:L.x;const lh=L.size*L.lh;ls.forEach((l,i)=>ctx.fillText(l,ax,L.y+i*lh+(lh-L.size)/2));setLS(ctx,0);ctx.textAlign='left';L.h=Math.max(1,ls.length)*lh;}
  ctx.restore();boxes[L.id]={x:L.x,y:L.y,w:L.w,h:L.type==='text'?L.h:L.h};});
 return boxes;}
window.StudioEngine={derive,richLines,resolveText,PRESETS,ASSET,LOGO_OF,ICONS,TYPES,FIELDS,DEF,dims,geo,genLayers,drawLayers,srcUrl,col,resFam};
})();
