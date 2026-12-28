const $=id=>document.getElementById(id),fmt=(v,n=2)=>Number.isFinite(v)?v.toLocaleString('ru-RU',{minimumFractionDigits:n,maximumFractionDigits:n}):'—',stamp=t=>new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let d,cur='USD',side='sell',only=false,offline=false,favs=new Set(JSON.parse(localStorage.fxStars||'[]'));
function rank(c){
 const key=c+side;
 return d.banks.map(b=>{
 const a=b[c+'buy'],z=b[c+'sell'],why=!a||!z?'Нет пары':a>z?'Проверить условия':Date.now()-b.time>7200000?'Старый курс':'';
 return {...b,a,z,why,v:b[key]};
 }).sort((a,b)=>Number(!!a.why)-Number(!!b.why)||(side==='sell'?1:-1)*(a.v-b.v));
}
function render(){
 if(!d)return;
 const buy=side==='sell',k=cur+side,all=rank(cur),ok=all.filter(b=>!b.why),top=ok[0],price=top?.v;
 $('status').textContent='Наличные · '+d.banks.length+' банков · Снимок '+stamp(d.at)+' МСК';
 $('alert').innerHTML=offline||Date.now()-d.at>3600000?'<div class="warn">Нет свежего обновления. Показан последний снимок.</div>':'';
 $('buy').className=buy?'on':'';$('sell').className=buy?'':'on';
 $('cards').innerHTML=['USD','EUR'].map(c=>{
 const b=rank(c).find(x=>!x.why);
 return '<button class="card '+(cur===c?'active':'')+'" data-c="'+c+'">'+c+' / RUB '+(cur===c?'<span class="tag">Выбрано</span>':'')+'<strong>'+fmt(b?.v)+' ₽</strong>'+(b?esc(b.name):'Нет свежих цен')+'<small>ЦБ '+fmt(d.cb?.[c],4)+' ₽</small></button>';
 }).join('');
 $('explain').textContent=buy?'Вы покупаете валюту. Выше в списке банки, которые продают её дешевле.':'Вы продаёте валюту. Выше в списке банки, которые покупают её дороже.';
 $('unit').textContent='Сумма в '+cur;
 let amt=$('amount').valueAsNumber,valid=price&&amt>0&&amt<=1e8;
 $('total').textContent=valid?fmt(price*amt)+' ₽':'—';
 const mid=ok.length?(ok[Math.floor(ok.length/2)].v+ok[Math.floor((ok.length-1)/2)].v)/2:0;
 $('note').textContent=valid?(buy?'Заплатите':'Получите')+' в банке «'+top.name+'». Разница с медианой '+fmt(Math.abs(mid-price)*amt)+' ₽ без комиссий.':price?'Введите сумму от 0 до 100 млн':'Нет свежих пар для расчёта';
 $('heading').textContent=cur+' · '+ok.length+' в рейтинге';
 $('fav').className=only?'on win':'';$('fav').textContent=(only?'★':'☆')+' Избранные';
 const rows=all.filter(b=>(!only||favs.has(b.id))&&b.name.toLowerCase().includes($('search').value.toLowerCase().trim()));
 $('list').innerHTML='<div class="sub"><span>Банк и время</span><span>Покупает</span><span>Продаёт</span></div>'+rows.map(b=>'<div class="'+(b.why?'muted':'')+'"><div class="name"><button class="star" aria-label="Избранное '+esc(b.name).replaceAll('"','')+'" data-bank="'+b.id+'">'+(favs.has(b.id)?'★':'☆')+'</button><span><a target="_blank" rel="noopener" href="https://bankiros.ru/bank/'+b.id+'/currency/kazan">'+esc(b.name)+'</a><small>'+stamp(b.time)+(b.why?' · '+b.why:'')+'</small></span></div>'+[b.a,b.z].map((v,i)=>'<span class="'+(!b.why&&v===price&&i===Number(buy)?'win':'')+'">'+fmt(v)+'</span>').join('')+'</div>').join('')+(rows.length?'':'<p>Нет банков по этому фильтру</p>');
 $('goal').textContent=cur+(buy?' не дороже':' не дешевле')+' (₽)';
 if(document.activeElement!==$('target'))$('target').value=localStorage['fx'+k]||'';
 let goal=$('target').valueAsNumber;
 $('tip').textContent=goal>0&&price?((buy?price<=goal:price>=goal)?'Цель достигнута · '+top.name:'До цели '+fmt(Math.abs(price-goal))+' ₽'):'Проверяется, пока приложение открыто.';
 $('cb').textContent=d.cb?'ЦБ РФ на '+d.cb.date+' · '+cur+' '+fmt(d.cb[cur],4)+' ₽'+(price?' · отличие '+fmt(price-d.cb[cur],4)+' ₽':''):'Курс ЦБ недоступен';
 const pts=d.history.filter(p=>p[k]&&Date.now()-p.at<86400000),v=pts.map(p=>p[k]),lo=Math.min(...v),hi=Math.max(...v);
 $('delta').textContent='';$('history').textContent='';
 if(pts.length<2){$('chart').textContent='График появится после двух свежих замеров.';return}
 const diff=v.at(-1)-v[0];$('delta').textContent=(diff>0?'+':'')+fmt(diff)+' ₽';
 const path=pts.map((p,i)=>(i?'L':'M')+((p.at-pts[0].at)/(pts.at(-1).at-pts[0].at||1)*320)+' '+(hi===lo?50:90-80*(p[k]-lo)/(hi-lo))).join(' ');
 $('chart').innerHTML='<svg viewBox="0 0 320 100" preserveAspectRatio="none"><path d="'+path+' L320 100 H0 Z" fill="#dcf6ef"/><path d="'+path+'" stroke="#008673" stroke-width="3" fill="none"/></svg>';
 $('history').textContent=stamp(pts[0].at)+' – '+stamp(pts.at(-1).at)+' · '+fmt(lo)+'–'+fmt(hi)+' ₽';
}
async function refresh(){
 $('refresh').disabled=true;
 try{
 const r=await fetch('https://raw.githubusercontent.com/ra000az-byte/3d-cost-calculator/main/rates.json?t='+Math.floor(Date.now()/60000),{cache:'no-store',signal:AbortSignal.timeout(9000)}).catch(()=>null);
 const x=await (r?.ok?r:await fetch('./rates.json',{cache:'no-store'})).json();
 if(!d||x.at>=d.at)d=x;localStorage.fxLast=JSON.stringify(d);offline=false;
 }catch{offline=true;d=d||JSON.parse(localStorage.fxLast||'null');if(!d)$('status').textContent='Не удалось загрузить курсы. Повторите попытку.'}
 $('refresh').disabled=false;render();
}
$('refresh').onclick=refresh;$('buy').onclick=()=>{side='sell';render()};$('sell').onclick=()=>{side='buy';render()};
$('cards').onclick=e=>{cur=e.target.closest('button')?.dataset.c||cur;render()};
$('fav').onclick=()=>{only=!only;render()};
$('list').onclick=e=>{let id=e.target.dataset.bank;if(!id)return;favs.has(id)?favs.delete(id):favs.add(id);localStorage.fxStars=JSON.stringify([...favs]);render()};
$('search').oninput=$('amount').oninput=render;
$('target').oninput=()=>{localStorage['fx'+cur+side]=$('target').value;render()};
$('csv').onclick=()=>{if(!d)return;const a=document.createElement('a');a.download='Kazan-'+cur+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeffБанк;Покупает;Продаёт;МСК;Статус\n'+rank(cur).map(b=>[b.name.replace(/[;"\n]/g,' '),fmt(b.a),fmt(b.z),stamp(b.time),b.why||'В рейтинге'].join(';')).join('\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
refresh();setInterval(refresh,180000);if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js');
