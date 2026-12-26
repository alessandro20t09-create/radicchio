import {config} from './config.js';
const V='https://www.gstatic.com/firebasejs/12.0.0/firebase-';
const $=i=>document.getElementById(i);
const el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
const [A,Au,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+n+'.js'))).catch(e=>{$('msg').textContent='Serve internet per il primo avvio.';throw e});
if(!config.apiKey){$('msg').textContent='Manca la configurazione di Firebase (config.js).';throw 0}
const app=A.initializeApp(config),auth=Au.getAuth(app);
const db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})});
const num=n=>(+n||0).toLocaleString('it-IT',{maximumFractionDigits:2});
const eur=n=>num(n)+' €',day=s=>s?s.split('-').reverse().join('/'):'senza data';
const plus=s=>{if(!s)return'';const d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+18);return d.toISOString().slice(0,10)};
const T=[
['vendite','Vendite','🛒',[['data','Data consegna','date'],['cliente','Cliente'],['panetti','Panetti venduti','number'],['kg','Kg venduti','number'],['incasso','Incasso (€)','number']],r=>[r.cliente,`${day(r.data)}, ${num(r.panetti)} panetti, ${num(r.kg)} kg`,eur(r.incasso)]],
['prenotazioni','Prenotazioni','📅',[['data','Consegna prevista','date'],['cliente','Cliente'],['indirizzo','Indirizzo'],['kg','Kg prenotati','number']],(r,all)=>[r.cliente,`${day(r.data)} ${r.indirizzo||''} (giorno: ${num(all.filter(x=>x.data===r.data).reduce((s,x)=>s+(+x.kg||0),0))} kg)`,num(r.kg)+' kg']],
['pompe','Pompe','💧',[['data','Messa in acqua','date'],['cassette','N° cassette','number']],r=>['Messa in acqua '+day(r.data),`Fine ciclo ${day(plus(r.data))}, ${num(r.cassette)} cassette`,num(r.cassette*4)+' kg']],
['contabilita','Contabilità','💶'],
['regalati','Regalati','🎁',[['cliente','Nome'],['piante','Piante','number'],['kg','Kg','number']],r=>[r.cliente,num(r.piante)+' piante',num(r.kg)+' kg']]];
const data={vendite:[],prenotazioni:[],pompe:[],regalati:[]};
let picked,tab=0,spese=140,cur=null,subs=[];
function item(a,b,c,fn){const d=el('div');d.className='item';const t=el('div',a);t.append(el('small',b));d.append(t,el('span',c));d.onclick=fn||null;$('list').append(d)}
function draw(){
 const [key,name,,fields,row]=T[tab];$('title').textContent='Radicchio: '+name;$('list').textContent='';$('add').hidden=!fields;
 [...$('nav').children].forEach((b,i)=>b.setAttribute('aria-current',i===tab));
 if(fields){[...data[key]].sort((a,b)=>(b.data||'').localeCompare(a.data||'')).forEach(r=>item(...row(r,data[key]),()=>open(r)));if(!data[key].length)$('list').append(el('p','Ancora niente. Tocca Aggiungi.'));return}
 const sum=(k,f)=>data[k].reduce((s,x)=>s+(+x[f]||0),0);
 const p=sum('vendite','panetti'),kg=sum('vendite','kg'),tot=sum('vendite','incasso'),utile=Math.max(0,tot-spese);
 [['Panetti venduti',num(p)],['Kg venduti',num(kg)],['Peso medio panetto',num(p?kg/p:0)+' kg'],['Totale incassato',eur(tot)]].forEach(([a,c])=>item(a,'',c));
 item('Spese totali da rientrare','Tocca per cambiare',eur(spese),()=>open({id:'spese',spese}));
 [['Spesa per socio',eur(spese/2)],['Ancora da recuperare',eur(Math.max(0,spese-tot))],['Spese rientrate?',tot>=spese?'SÌ':'NO'],['Utile netto',eur(utile)],['Quota Socio 1',eur(utile/2)],['Quota Socio 2',eur(utile/2)],['Media per panetto',eur(p?tot/p:0)],['Media per kg',eur(kg?tot/kg:0)],['Kg prenotati',num(sum('prenotazioni','kg'))],['Kg regalati',num(sum('regalati','kg'))]].forEach(([a,c])=>item(a,'',c));
 const i=el('input');i.type='file';i.accept='.json';const l=el('label','Importa i dati dal file dati-radicchio.json');l.append(i);$('list').append(l);
 i.onchange=()=>{picked=i.files[0];go.textContent='Carica dati: '+picked.name};
 const go=el('button',picked?'Carica dati: '+picked.name:'Carica dati');go.type='button';$('list').append(go);
 go.onclick=async()=>{
  const file=picked;if(!file){alert('Prima scegli il file dati-radicchio.json');return}
  let j;try{j=JSON.parse(await file.text())}catch{alert('File non valido: '+file.name);return}
  const b=F.writeBatch(db);let n=0;
  for(const k in data)(j[k]||[]).forEach(({id,...r})=>{b.set(id?F.doc(db,k,id):F.doc(F.collection(db,k)),r);n++});
  if(!n){alert('Nel file '+file.name+' non ci sono dati.');return}
  go.disabled=true;go.textContent='Carico...';
  try{await b.commit();alert('Caricate '+n+' righe.')}catch(e){alert('Errore: '+e.code+' '+e.message)}
  draw();
 };
}
function open(r){
 cur=r;const f=r.id==='spese'?[['spese','Spese (€)','number']]:T[tab][3];$('fields').textContent='';$('del').hidden=!r.id||r.id==='spese';$('del').textContent='Elimina';
 for(const [k,lab,type] of f){const l=el('label',lab),i=el('input');i.name=k;i.type=type||'text';if(type==='number'){i.step='any';i.min=0}if(k==='cliente')i.required=true;i.value=r[k]??'';l.append(i);$('fields').append(l)}
 $('dlg').showModal();
}
const fail=()=>$('msg').textContent='Accesso negato o errore: controlla le regole di Firebase.';
$('edit').onsubmit=e=>{e.preventDefault();const o={};for(const i of $('fields').querySelectorAll('input'))o[i.name]=i.type==='number'?+i.value:i.value.trim();
 const k=T[tab][0],ref=cur.id==='spese'?F.doc(db,'impostazioni','spese'):cur.id?F.doc(db,k,cur.id):F.doc(F.collection(db,k));
 F.setDoc(ref,o).catch(fail);$('dlg').close()};
$('no').onclick=()=>$('dlg').close();
$('del').onclick=()=>{if($('del').textContent==='Elimina'){$('del').textContent='Confermi?';return}F.deleteDoc(F.doc(db,T[tab][0],cur.id)).catch(fail);$('dlg').close()};
$('add').onclick=()=>open({});
T.forEach(([,n,icon],i)=>{const b=el('button');b.append(el('i',icon),n);b.onclick=()=>{tab=i;draw()};$('nav').append(b)});
$('login').onsubmit=e=>{e.preventDefault();Au.signInWithEmailAndPassword(auth,$('em').value,$('pw').value).catch(()=>$('msg').textContent='Email o password errate.')};
Au.onAuthStateChanged(auth,u=>{
 subs.forEach(s=>s());subs=[];$('login').hidden=!!u;$('nav').hidden=!u;$('add').hidden=true;$('list').textContent='';$('msg').textContent='';
 if(!u)return;
 for(const k in data)subs.push(F.onSnapshot(F.collection(db,k),s=>{data[k]=s.docs.map(d=>({...d.data(),id:d.id}));draw()},fail));
 subs.push(F.onSnapshot(F.doc(db,'impostazioni','spese'),d=>{if(d.exists())spese=d.data().spese;draw()},fail));
 draw();
});
