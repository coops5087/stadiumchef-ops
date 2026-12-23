{
const C=MBSCosting,$=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),
 usd=v=>v==null||!isFinite(v)?'–':(v<0?'-$':'$')+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),num=s=>{const v=parseFloat(String(s??'').replace(/[$,%\s]/g,''));return v>=0?v:null},day=s=>s?+s.slice(5,7)+'/'+ +s.slice(8)+'/'+s.slice(2,4):'not loaded',
 SRC={S:'Sysco',P:'Sysco Produce',R:'Royal',G:'GFI',H:'Halperns',N:'Fortune',F:'FreshPoint',T:'Tropical'},VEN={all:'All vendors',G:'GFI',SP:'Sysco',R:'Royal',H:'Halperns',NFT:'Others'},BU={wz:'oz',fz:'fl oz',ea:'each'},
 UN={oz:['wz',1],lb:['wz',16],each:['ea',1],'fl oz':['fz',1],tsp:['fz',1/6],Tbsp:['fz',.5],cup:['fz',8],pint:['fz',16],quart:['fz',32],gallon:['fz',128],gram:['wz',.03527]};
const blank=()=>({t:'',q:'',u:'oz',y:'100',src:null,per:'',by:'',hp:'',note:''}),fresh0=()=>({one:1,name:'',y:'1',price:'',edit:'',rows:[]});
const S={mine:Object.create(null),d:fresh0(),v:"all",del:null,version:"",editVersion:"",busy:false,loaded:false};
let prices={asOf:{weekly:"",mog:""},rows:[]},E;
const keep=()=>{},engine=()=>{E=C.Engine({recipes:{},map:{}},prices,{recipes:S.mine})},note=(id,t)=>{$(id).textContent=t;$(id).hidden=!t};
async function api(action,body){
 const response=await fetch('/cost-a-menu/api/'+action,body===undefined?{cache:'no-store',credentials:'same-origin'}:{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify(body)});
 if(response.status===401){location.replace('/cost-a-menu/login');throw new Error('Your session expired. Sign in again.')}
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||'Unable to connect. Try again.');
 return data;
}
function setShared(data){S.mine=Object.assign(Object.create(null),data.items);S.version=data.version;engine();list();total();}
async function refreshList(quiet=false){if(S.busy)return;try{const data=await api('recipes');if(data.version!==S.version||!S.loaded)setShared(data);$('sync').textContent='Shared list · synced '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});}catch(e){$('sync').textContent='Shared list unavailable. Refresh to retry.';if(!quiet)note('msg',e.message)}}
async function share(body){if(S.busy||!S.loaded)throw new Error('Wait for the shared list to connect.');S.busy=true;$('save').disabled=true;
 try{const data=await api('recipes',body);setShared(data);return data}finally{S.busy=false;$('save').disabled=!S.loaded}}

const SYN={boneless:'bnls',breast:'brst',chicken:'chix',shredded:'shrd',shred:'shrd',frozen:'frz',cooked:'ckd',breaded:'brd',sliced:'sli',brown:'brn',black:'blk',ground:'grnd',powder:'pwdr',cheddar:'chdr',white:'wht',jumbo:'jbo',peeled:'pld',diced:'dcd',mayo:'mayonnaise',bbq:'barbecue',barbecue:'bbq',salted:'sltd',unsalted:'unsltd',whole:'whl',smoked:'smk',mustard:'must',hotdog:'frank'};
let hay=null,hayFor=null;
function search(q,n){if(hayFor!==prices){hayFor=prices;hay=prices.rows.map(r=>' '+C.key(r[2]+' '+(r[10]||'')+' '+r[1]))}
 const w=C.key(q).split(' ').filter(Boolean).map(x=>{const s=x.length>4?x.replace(/(oes|s)$/,m=>m==='oes'?'o':''):x.replace(/s$/,'');return[s,SYN[x],SYN[s]].filter(Boolean)});if(!w.length||C.key(q).length<3)return[];
 const out=[];hay.forEach((t,i)=>{const r=prices.rows[i];if(S.v!=='all'&&!S.v.includes(r[0]))return;if(!w.every(a=>a.some(x=>t.includes(x))))return;let s=0;for(const a of w)if(a.some(x=>t.includes(' '+x)))s+=2;if(w[0].some(x=>t.startsWith(' '+x)))s+=3;if(r[9]||!r[6])s+=1;out.push([s-t.length/60,r])});return out.sort((a,b)=>b[0]-a[0]).slice(0,n).map(x=>x[1])}
const per=b=>b==='L'?' a lb':b==='?'?'':' a case',where=r=>`${SRC[r[0]]} ${esc(r[1])}${r[3]?', '+esc(r[3]):''}`,
 both=r=>r[6]?`MOG price${r[9]&&Math.abs(r[9]-r[4])>.004?`, ${SRC[r[0]]} lists ${usd(r[9])}`:''}`:SRC[r[0]]+' price';
const rowOf=r=>r.src&&r.src.s?E.idx.get(r.src.s+':'+MBSPrices.norm(r.src.i)):null,subUnit=id=>{for(const c of Object.values(E.recipes))for(const g of c.ing)if(g.sub===id)return g.m;return'ea'};
function solve(r){const u=UN[r.u]||UN.oz,q=num(r.q),y=(num(r.y)||100)/100,o={need:'',ing:null,ext:null};
 const done=(g,unit)=>{if(!(q>0)){o.need='Enter the amount';return o}o.ing={n:r.t,p:'',q:+(q*u[1]).toFixed(5),m:u[0],y,...g};o.ext=unit/y*q*u[1];return o};
 if(!r.src)return o;
 if(r.src.hand){const p=num(r.hp);if(p==null){o.need='Enter your price';return o}return done({hand:p/u[1]},p/u[1])}
 if(r.src.sub){const id=r.src.sub,s=E.recipes[id];if(!s){o.need='That saved item was deleted';return o}const m=s.um||subUnit(id);if(m!==u[0]){o.need='Change the unit to '+BU[m];return o}return done({n:id,sub:id},E.cost(id).batch/s.y)}
 const x=rowOf(r);if(!x){o.need='No longer on the price sheets. Remove it and add another.';return o}
 const by=x[5]==='?'?(r.by||(x[0]==='H'&&x[4]<40?'L':'')):x[5];o.by=by;if(!by){o.need='Is the price for a case or a pound?';return o}
 const pk=by==='L'?{n:16,m:'wz'}:C.pack(x[3]),own=num(r.per),p=own>0?own*u[1]:pk&&pk.m===u[0]?pk.n:null;o.ask=!(pk&&pk.m===u[0])||(own>0&&Math.abs(p/pk.n-1)>.001);
 if(!p){o.need=`How many ${r.u==='each'?'pieces':r.u} are in ${by==='L'?'a pound':'a case'}?`;return o}
 return done({n:x[2]+' ('+SRC[x[0]]+' '+x[1]+')',map:{s:x[0],i:x[1],u:p,b:by,n:r.note||''}},x[4]/p)}
function info(r,i){const x=rowOf(r),o=solve(r);let h='';
 if(r.src.hand)h=`<div class="ask"><span>Your price $</span><input id="hp-${i}" data-r="${i}" data-k="hp" inputmode="decimal" aria-label="Your price for ${esc(r.t)}" value="${esc(r.hp)}"><span>per ${esc(r.u)}</span></div>`;
 else if(r.src.sub)h='<div class="sub">Saved item</div>';
 else if(x){h=`<div class="sub">${where(x)}, ${usd(x[4])}${per(o.by||x[5])}. ${both(x)}.</div>`;if(x[5]==='?')h+=`<div class="ask"><label>Price is for<select id="by-${i}" data-r="${i}" data-k="by" data-re="1"><option value="">choose</option><option value="L"${o.by==='L'?' selected':''}>a pound</option><option value="C"${o.by==='C'?' selected':''}>a case</option></select></label></div>`;if(o.ask&&o.by)h+=`<div class="ask"><span>${o.by==='L'?'A pound':'A case'} has</span><input id="per-${i}" data-r="${i}" data-k="per" inputmode="decimal" aria-label="How many are in it" value="${esc(r.per)}"><span>${r.u==='each'?'pieces':esc(r.u)}</span></div>`}
 if(num(r.y)&&num(r.y)!==100)h+=`<div class="sub">Costed at a ${esc(r.y)}% yield</div>`;if(r.note)h+=`<div class="sub">Check: ${esc(r.note)}</div>`;return h+`<div class="sub bad" id="nd-${i}">${esc(o.need)}</div>`}
function draw(focus){const d=S.d;for(const k of['name','price','y'])$(k).value=d[k];const c=d.edit&&S.mine[d.edit]&&S.mine[d.edit].comp;$('yl').textContent=c?'How much it makes, '+S.mine[d.edit].yu:'How many it makes';
 $('ings').innerHTML=d.rows.map((r,i)=>`<div class="ing"><div><b>${esc(r.t)}</b><div id="in-${i}">${info(r,i)}</div></div><input id="q-${i}" data-r="${i}" data-k="q" inputmode="decimal" aria-label="Amount of ${esc(r.t)}" placeholder="Amount" value="${esc(r.q)}"><select id="u-${i}" data-r="${i}" data-k="u" data-re="1" aria-label="Unit for ${esc(r.t)}">${Object.keys(UN).map(u=>`<option${u===r.u?' selected':''}>${u}</option>`).join('')}</select><div class="c" id="c-${i}"></div><button class="x" data-rm="${i}" aria-label="Remove ${esc(r.t)}">×</button></div>`).join('');
 total();if(focus&&$(focus))$(focus).focus()}
function total(){const d=S.d,s=d.rows.map(solve),sum=s.reduce((a,o)=>a+(o.ext||0),0),ok=s.filter(o=>o.ext!=null).length,y=num(d.y),p=num(d.price),c=ok&&y>0?sum/y:null;
 s.forEach((o,i)=>{$('c-'+i).textContent=o.ext==null?'–':usd(o.ext);$('nd-'+i).textContent=o.need});const part=ok<s.length&&ok;
 $('o1').textContent=c!=null&&p?(c/p*100).toFixed(1)+'%':'–';$('o1l').textContent='food cost'+(part?', not all ingredients are costed yet':c!=null&&!p?', enter a price to see it':'');$('o2').textContent=usd(c);const cp=d.edit&&S.mine[d.edit]&&S.mine[d.edit].comp;$('math').textContent=c==null?'':cp||y!==1?`Ingredients ${usd(sum)} ÷ ${d.y} ${cp?S.mine[d.edit].yu:'made'} = ${usd(c)}${cp?'':' each'}`:`Ingredients add up to ${usd(sum)} for one item`;$('o3').textContent=c!=null&&p?usd(p-c):'–';return s}
function drawHits(){const q=$('find').value;if(C.key(q).length<3){$('hits').innerHTML='';return}const h=search(q,40);
 $('hits').innerHTML=`<div class="hits">${h.map(r=>`<button data-s="${r[0]}" data-i="${esc(r[1])}"><span>${esc(r[2])}</span><span class="p">${usd(r[4])}${per(r[5])}</span><span class="sub">${where(r)}</span><span class="sub p">${both(r)}</span></button>`).join('')}<button id="hand"><span>${h.length?'Not here? ':'No match'+(S.v==='all'?'':' at '+VEN[S.v])+'. '}Add “${esc(q.trim())}” with my own price</span></button></div>`}
const vend=()=>$('vend').innerHTML=Object.entries(VEN).map(([k,n])=>`<button data-v="${k}" aria-pressed="${k===S.v}">${n}</button>`).join('');
const cost1=k=>{const c=E.cost(k);return c.batch/(S.mine[k].comp?num(S.mine[k].yv)||1:S.mine[k].y)};
function list(){const q=C.key($('rq').value),k=Object.keys(S.mine).filter(x=>C.key(x).includes(q)).sort((a,b)=>a.replace(/^[A-Z]{3}-/,'').localeCompare(b.replace(/^[A-Z]{3}-/,'')));
 $('list').innerHTML=k.map(n=>{const r=S.mine[n],c=cost1(n),miss=E.cost(n).missing.length;return`<div class="it"><div><button class="link nm" data-open="${esc(n)}">${esc(n)}</button>${miss?'<div class="sub bad">An ingredient needs a price</div>':''}</div><div class="n">${usd(c)}<div class="sub">${r.comp?'per '+esc(r.yu):r.price?(c/r.price*100).toFixed(1)+'%':'no price'}</div></div><button class="link" data-del="${esc(n)}" aria-label="Delete ${esc(n)}">${S.del===n?'Sure?':'Delete'}</button></div>`}).join('')||`<p class="sub">${q?'No saved item by that name.':'Nothing saved yet.'}</p>`}
async function save(){if(S.busy||!S.loaded)return;const d=S.d,name=d.name.trim(),y=num(d.y),old=d.edit&&S.mine[d.edit];if(!name)return note('msg','Give the item a name.');if(!(y>0))return note('msg','Enter how many it makes.');if(!d.rows.length)return note('msg','Add at least one ingredient.');
 const clash=Object.keys(S.mine).find(k=>C.key(k)===C.key(name));if(clash&&clash!==d.edit)return note('msg','You already saved an item called '+clash+'. Open it below, or use a different name.');
 const s=d.rows.map(solve),b=s.findIndex(o=>!o.ing);if(b>=0)return note('msg',d.rows[b].t+': '+s[b].need);
 const f=old&&old.comp?(UN[old.yu]||['',1])[1]:1,rec={al:[],tr:{},depts:['clubs','concessions','suites','catering'],um:'ea',comp:false,notes:'',...old,y:+(y*f).toFixed(4),yv:d.y,k:0,ing:s.map(o=>o.ing),rows:JSON.parse(JSON.stringify(d.rows)),price:num(d.price)};
 try{await share({op:'save',name,previous:d.edit||'',version:d.edit?S.editVersion:S.version,recipe:rec});S.d.edit=S.d.name=name;S.editVersion=S.version;keep();engine();draw();list();note('msg',name+' was saved to the shared list.');}
 catch(e){note('msg',e.message+' Your draft is still here.');await refreshList(true);}}

const reset=()=>{S.d=fresh0();S.editVersion='';keep();note('msg','');$('find').value='';drawHits();draw('name')};
function all(){engine();const g=prices.rows.filter(r=>r[0]==='G').length;$('fresh').textContent=prices.rows.length?`${prices.rows.length.toLocaleString('en-US')} items, ${g.toLocaleString('en-US')} from GFI. Vendor prices ${day(prices.asOf.weekly)}, MOG ${day(prices.asOf.mog)}.`:'No vendor prices loaded. An administrator must upload both workbooks.';draw();list();drawHits()}
$('find').oninput=drawHits;$('rq').oninput=list;$('save').onclick=save;$('new').onclick=reset;$('refresh-list').onclick=()=>refreshList();
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;if(d.d){S.d[d.d]=t.value;keep();note('msg','');total()}else if(d.r!=null&&!d.re){S.d.rows[d.r][d.k]=t.value;keep();note('msg','');total()}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;if(!d.re)return;const r=S.d.rows[d.r];r[d.k]=t.value;if(d.k==='u')r.per='';keep();$('in-'+d.r).innerHTML=info(r,+d.r);total();if(!t.isConnected&&$(t.id))$(t.id).focus()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&/^(q|per|hp)-/.test(e.target.id)){e.preventDefault();$('find').focus()}});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,R=S.d.rows;if(!d.del&&S.del){S.del=null;list()}
 if(d.v){S.v=d.v;vend();drawHits();$('find').focus()}
 else if(d.s||b.id==='hand'){const r=blank();if(d.s){const x=E.idx.get(d.s+':'+MBSPrices.norm(d.i)),k=x[5]==='C'&&C.pack(x[3]);r.t=x[2];r.src={s:d.s,i:d.i};if(k&&k.m!=='wz')r.u=BU[k.m]}else{r.t=$('find').value.trim();r.src={hand:1};r.u='each'}R.push(r);keep();$('find').value='';drawHits();draw((r.src.hand?'hp-':'q-')+(R.length-1))}
 else if(d.rm){R.splice(d.rm,1);keep();draw();$('find').focus()}
 else if(d.open){if(S.busy)return;const r=S.mine[d.open];if(!r)return;S.editVersion=S.version;S.d={one:1,name:d.open,y:String(r.yv??r.y),price:r.price??'',edit:d.open,rows:JSON.parse(JSON.stringify(r.rows))};keep();note('msg','');draw();scrollTo(0,0);$('name').focus({preventScroll:true})}
 else if(d.del){if(S.busy)return;if(S.del!==d.del){S.del=d.del;list();return}S.del=null;try{await share({op:'delete',name:d.del,version:S.version});if(S.d.edit===d.del){S.d.edit='';S.editVersion='';keep()}engine();draw();list();note('msg',d.del+' was removed from the shared list.')}catch(e){note('msg',e.message);await refreshList(true)}}});

(async()=>{vend();engine();draw();$('save').disabled=true;
 try{const [p,r]=await Promise.all([api('prices'),api('recipes')]);prices=p;S.loaded=true;setShared(r);all();$('save').disabled=false;$('sync').textContent='Shared list connected';}
 catch(e){$('fresh').textContent='Could not load the protected pricing or shared items.';note('msg',e.message+' Reload to retry.');return}
 setInterval(()=>{if(document.visibilityState==='visible')refreshList(true)},20000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshList(true)});
})();
}
