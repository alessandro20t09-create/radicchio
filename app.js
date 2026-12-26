import {config} from './config.js';
const V='https://www.gstatic.com/firebasejs/12.0.0/firebase-';
const $=i=>document.getElementById(i);
const el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e};
if('serviceWorker' in navigator){
  let refreshing=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(refreshing)return;
    refreshing=true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js');
}
const [A,Au,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+n+'.js'))).catch(e=>{$('msg').textContent='Serve internet per il primo avvio.';throw e});
if(!config.apiKey){$('msg').textContent='Manca la configurazione di Firebase (config.js).';throw 0}
const app=A.initializeApp(config),auth=Au.getAuth(app);
const db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})});
const num=n=>(+n||0).toLocaleString('it-IT',{maximumFractionDigits:2});
const eur=n=>num(n)+' €',day=s=>s?s.split('-').reverse().join('/'):'senza data';
const plus=s=>{if(!s)return'';const d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+18);return d.toISOString().slice(0,10)};
const T=[
['vendite','Vendite','🛒',[['data','Data consegna','date',1],['cliente','Cliente','text',1],['panetti','Panetti venduti','number',1],['kg','Kg venduti','number',1],['incasso','Incasso (€)','number',1]],r=>[r.cliente,`${day(r.data)}, ${num(r.panetti)} panetti, ${num(r.kg)} kg`,eur(r.incasso)]],
['prenotazioni','Prenotazioni','📅',[['data','Consegna prevista','date',1],['cliente','Cliente','text',1],['indirizzo','Indirizzo','text',0],['kg','Kg prenotati','number',1]],(r,all)=>[r.cliente,`${day(r.data)} ${r.indirizzo||''} (giorno: ${num(all.filter(x=>x.data===r.data).reduce((s,x)=>s+(+x.kg||0),0))} kg)`,num(r.kg)+' kg']],
['pompe','Pompe','💧',[['data','Messa in acqua','date',1],['cassette','N° cassette','number',1]],r=>['Messa in acqua '+day(r.data),`Fine ciclo ${day(plus(r.data))}, ${num(r.cassette)} cassette`,num(r.cassette*4)+' kg']],
['contabilita','Contabilità','💶'],
['regalati','Regalati','🎁',[['cliente','Nome','text',1],['piante','Piante','number',1],['kg','Kg','number',1]],r=>[r.cliente,num(r.piante)+' piante',num(r.kg)+' kg']]];
const data={vendite:[],prenotazioni:[],pompe:[],regalati:[]};
let tab=0,spese=140,cur=null,subs=[],errMsg='';
function item(a,b,c,fn){const d=el('div');d.className='item';const t=el('div',a);t.append(el('small',b));d.append(t,el('span',c));d.onclick=fn||null;$('list').append(d)}
function setMsg(txt,isErr=false){errMsg=isErr?txt:'';$('msg').textContent=txt}
function exportJson(){
 const payload={exportedAt:new Date().toISOString(),spese,...data};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=el('a');a.href=url;a.download='dati-radicchio.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function draw(){
 const [key,name,,fields,row]=T[tab];$('title').textContent='Radicchio: '+name;$('list').textContent='';$('add').hidden=!fields;
 if(errMsg)$('msg').textContent=errMsg;
 [...$('nav').children].forEach((b,i)=>b.setAttribute('aria-current',i===tab));
 if(fields){[...data[key]].sort((a,b)=>(b.data||'').localeCompare(a.data||'')).forEach(r=>item(...row(r,data[key]),()=>open(r)));if(!data[key].length)$('list').append(el('p','Ancora niente. Tocca Aggiungi.'));return}
 const sum=(k,f)=>data[k].reduce((s,x)=>s+(+x[f]||0),0);
 const p=sum('vendite','panetti'),kg=sum('vendite','kg'),tot=sum('vendite','incasso'),utile=Math.max(0,tot-spese);
 [['Panetti venduti',num(p)],['Kg venduti',num(kg)],['Peso medio panetto',num(p?kg/p:0)+' kg'],['Totale incassato',eur(tot)]].forEach(([a,c])=>item(a,'',c));
 item('Spese totali da rientrare','Tocca per cambiare',eur(spese),()=>open({id:'spese',spese}));
 [['Spesa per socio',eur(spese/2)],['Ancora da recuperare',eur(Math.max(0,spese-tot))],['Spese rientrate?',tot>=spese?'SÌ':'NO'],['Utile netto',eur(utile)],['Quota Socio 1',eur(utile/2)],['Quota Socio 2',eur(utile/2)],['Media per panetto',num(p?tot/p:0)],['Media per kg',num(kg?tot/kg:0)],['Kg prenotati',num(sum('prenotazioni','kg'))],['Kg regalati',num(sum('regalati','kg'))]].forEach(([a,c])=>item(a,'',c));
 const exp=el('button','Esporta dati-radicchio.json');exp.type='button';exp.style.margin='10px 0';exp.onclick=exportJson;$('list').append(exp);
 const i=el('input');i.type='file';i.accept='.json';const l=el('label','Importa i dati dal file dati-radicchio.json');l.append(i);$('list').append(l);
 i.onchange=async()=>{
  try{
   const file=i.files?.[0];if(!file)return;
   const j=JSON.parse(await file.text());
   if(!j||typeof j!=='object')throw 0;
   const b=F.writeBatch(db);
   for(const k in data){
    for(const raw of (Array.isArray(j[k])?j[k]:[])){
     const {id,...r}=raw||{};
     const ref=id?F.doc(db,k,String(id)):F.doc(F.collection(db,k));
     b.set(ref,r);
    }
   }
   if(typeof j.spese==='number'&&!Number.isNaN(j.spese)){
    b.set(F.doc(db,'impostazioni','spese'),{spese:j.spese},{merge:true});
   }
   await b.commit();
   setMsg('Dati importati.');
  }catch{setMsg('File non valido o errore di importazione.',true)}
  finally{i.value=''}
 };
}
function open(r){
 cur=r;const f=r.id==='spese'?[['spese','Spese (€)','number',1]]:T[tab][3];$('fields').textContent='';$('del').hidden=!r.id||r.id==='spese';$('del').textContent='Elimina';
 for(const [k,lab,type,req] of f){const l=el('label',lab),i=el('input');i.name=k;i.type=type||'text';if(type==='number'){i.step='any';i.min=0}if(req)i.required=true;i.value=r[k]??'';l.append(i);$('fields').append(l)}
 $('dlg').showModal();
}
const fail=()=>setMsg('Accesso negato o errore: controlla le regole di Firebase.',true);
$('edit').onsubmit=async e=>{
 e.preventDefault();
 const o={};for(const i of $('fields').querySelectorAll('input'))o[i.name]=i.type==='number'?+i.value:i.value.trim();
 const k=T[tab][0];
 try{
  if(cur.id==='spese'){await F.setDoc(F.doc(db,'impostazioni','spese'),o,{merge:true})}
  else{const ref=cur.id?F.doc(db,k,cur.id):F.doc(F.collection(db,k));await F.setDoc(ref,o)}
  errMsg='';$('dlg').close();
 }catch{fail()}
};
$('no').onclick=()=>$('dlg').close();
$('del').onclick=async()=>{
 if(!cur?.id||cur.id==='spese')return;
 if($('del').textContent==='Elimina'){$('del').textContent='Confermi?';return}
 try{await F.deleteDoc(F.doc(db,T[tab][0],cur.id));errMsg='';$('dlg').close()}catch{fail()}
};
$('add').onclick=()=>open({});
T.forEach(([,n,icon],i)=>{const b=el('button');b.append(el('i',icon),n);b.onclick=()=>{tab=i;draw()};$('nav').append(b)});
$('login').onsubmit=async e=>{
 e.preventDefault();
 try{await Au.signInWithEmailAndPassword(auth,$('em').value,$('pw').value);setMsg('')}
 catch{setMsg('Email o password errate.',true)}
};
Au.onAuthStateChanged(auth,u=>{
 subs.forEach(s=>s());subs=[];$('login').hidden=!!u;$('nav').hidden=!u;$('add').hidden=true;$('list').textContent='';setMsg('');
 if(!u)return;
 for(const k in data)subs.push(F.onSnapshot(F.collection(db,k),s=>{data[k]=s.docs.map(d=>({...d.data(),id:d.id}));draw()},fail));
 subs.push(F.onSnapshot(F.doc(db,'impostazioni','spese'),d=>{if(d.exists()&&typeof d.data().spese==='number')spese=d.data().spese;draw()},fail));
 draw();
});
