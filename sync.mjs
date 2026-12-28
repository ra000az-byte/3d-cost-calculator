import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const get=url=>execFileSync('curl',['-fsSL','-A','Mozilla/5.0 (Windows NT 10.0; Win64; x64) KazanFX/1.0','--max-time','35','--retry','2',url],{maxBuffer:6e6}).toString();
const snap=process.argv.includes('--snapshot');
const read=(n,url)=>snap?fs.readFileSync('../../work/web'+n+'.txt','utf8'):get(url);
const html=read(2,'https://bankiros.ru/currency/kazan');
if(!/Казани/i.test(html))throw Error('Missing Kazan data');
let banks=[];
for(const block of html.split(/<div class="xxx-tbl-row-group"/).slice(1)){
 const src=block.split('ic-time_icon')[0];
 const id=src.match(/data-bank-alias="([\w-]+)"/)?.[1];
 const name=src.match(/title="([^"]+)" data-url-img="[^"]*bank_logo/)?.[1]?.replaceAll('&amp;','&');
 const t=block.match(/ic-time_icon[^<]*<\/i>(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d)/);
 if(!id||!name||!t)continue;
 const time=Date.parse(t[3]+'-'+t[2]+'-'+t[1]+'T'+t[4]+':00+03:00');
 if(!time||time>Date.now()+300000)continue;
 let b={id,name,time};
 for(const [,type,v,c] of src.matchAll(/data-popup-converter-type="(buy|sell)"\s+data-popup-converter-multiplier="([\d.]+)"\s+data-popup-converter-cur="(USD|EUR)"/g)){
 if(+v>10&&+v<500)b[c+type]=+v;
 }
 if(b.USDsell||b.EURsell)banks.push(b);
}
if(banks.length<5)throw Error('Too few quotes: '+banks.length);
let last={};try{last=JSON.parse(fs.readFileSync('rates.json'))}catch{}
let cb=last.cb;
try{
 const xml=read(3,'https://www.cbr.ru/scripts/XML_daily.asp');
 const x={date:xml.match(/ValCurs Date="([^"]+)/)[1]};
 for(const c of ['USD','EUR'])x[c]=Number(xml.split('<CharCode>'+c+'</CharCode>')[1].match(/<Value>([\d,]+)/)[1].replace(',','.'));
 if(x.USD&&x.EUR)cb=x;
}catch{console.warn('CBR unavailable')}
const at=Date.now(), history=(last.history||[]).filter(p=>at-p.at<7*864e5);
const point={at};
for(const c of ['USD','EUR'])for(const side of ['sell','buy']){
 const k=c+side, v=banks.filter(b=>at-b.time<=7200000&&b[c+'buy']<=b[c+'sell']).map(b=>b[k]);
 if(v.length)point[k]=side==='sell'?Math.min(...v):Math.max(...v);
}
if((!point.USDsell||!point.EURsell)&&last.at)throw Error('No recent rates');
if(Object.keys(point).length>1)history.push(point);
fs.writeFileSync('rates.json',JSON.stringify({at,banks,cb,history}));
console.log(banks.length,point,cb);

