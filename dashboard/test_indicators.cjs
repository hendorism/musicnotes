const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
async function run(fail = false) {
  const elements = new Map();
  class Element {
    constructor(tag) {this.tagName=tag;this.children=[];this.textContent='';}
    set id(value){this._id=value;elements.set(value,this);} get id(){return this._id;}
    append(...items){this.children.push(...items);}
    insertRow(){const n=new Element('tr');this.append(n);return n;}
    insertCell(){const n=new Element('td');this.append(n);return n;}
    addEventListener(name,fn){this[name]=fn;}
  }
  for(const id of ['economicRows','refreshIndicators','indicatorUpdated','issStatus','issLatitude','issLongitude','issDetails','issMap']) {const n=new Element('div');n.id=id;}
  const intervals=[];const calls=[];const cache=new Map();
  let now=Date.now();
  class FakeDate extends Date {constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
  const document={hidden:false,getElementById:id=>elements.get(id),createElement:tag=>new Element(tag),addEventListener(){}};
  const fetch=async url=>{
    calls.push(url);
    if(fail) throw Error('offline');
    let data;
    if(url.includes('/positions?')) data=[{timestamp:now/1000-1,latitude:10,longitude:179,altitude:420,velocity:27000},{timestamp:now/1000+1,latitude:12,longitude:-179,altitude:420,velocity:27000}];
    else if(url.includes('market-snapshot')) data=JSON.parse(fs.readFileSync(__dirname+'/market-snapshot.json','utf8'));
    else if(url.includes('open.er-api')) data={result:'success',rates:{MXN:20},time_last_update_unix:now/1000};
    else if(url.includes('gold-api')) data={price:url.endsWith('XAU')?3000:30,updatedAt:new Date(now).toISOString()};
    else {const value=url.endsWith('DCOILBRENTEU')?80:url.endsWith('DCOILWTICO')?75:2;data={data:[{date:'2026-10-20',value},{date:'2026-10-21',value:null}]};}
    return {ok:true,json:async()=>data};
  };
  vm.runInNewContext(fs.readFileSync(__dirname+'/indicators.js','utf8'),{document,fetch,Date:FakeDate,AbortController,setTimeout,clearTimeout,setInterval:(fn,ms)=>intervals.push({fn,ms}),localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},console});
  await new Promise(resolve=>setImmediate(resolve));
  const value=id=>elements.get(id+'Value').textContent;
  assert.equal(elements.get('economicRows').children.filter(n=>n.className!=='metric-group').length,19);
  assert.ok(![...elements.keys()].some(id=>id.includes('seattleGas')||id.includes('diesel')));
  if(fail){assert.equal(value('rsi'),'Unavailable');assert.equal(elements.get('refreshIndicators').disabled,false);return;}
  assert.equal(value('usdToMxn'),'20.0000 MXN'); assert.equal(value('mxnToUsd'),'0.05000 USD');
  assert.equal(value('oilSpread'),'$5.00/bbl');assert.equal(value('goldSilver'),'100.00');
  assert.equal(value('curve'),'2.00 pp');assert.equal(elements.get('buffettDate').textContent,'2026 Q2');
  assert.equal(calls.filter(u=>u.endsWith('DCOILWTICO')).length,1);
  assert.equal(calls.filter(u=>u.endsWith('DCOILBRENTEU')).length,1);
  const display=intervals.find(t=>t.ms===500);assert.ok(display);display.fn();
  assert.equal(elements.get('issLatitude').textContent,'11.0000° N');
  assert.equal(elements.get('issLongitude').textContent,'180.0000° W');
  const before=calls.length;document.hidden=true;intervals.find(t=>t.ms===1000).fn();assert.equal(calls.length,before);
  document.hidden=false;now+=60000;display.fn();assert.equal(elements.get('issLatitude').textContent,'Unavailable');
  const beforeRefresh=calls.length;await elements.get('refreshIndicators').click();
  assert.equal(calls.length-beforeRefresh,1,'refresh should reuse cached public feeds and only reload the local snapshot');
}
(async()=>{await run();await run(true);console.log('PASS: 19 metrics, FX reciprocals, matched oil spread, cache reuse, units, quarter labels, 2 Hz ISS, dateline, stale positions, hidden-tab pause and offline recovery.');})().catch(e=>{console.error(e);process.exitCode=1;});
