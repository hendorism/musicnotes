const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const timers=new Map();let timerId=0,submitted=0;
class Element{
  constructor(){this.children=[];this.attributes={};this.events={};this.hidden=true;this.value='';}
  setAttribute(k,v){this.attributes[k]=v;} removeAttribute(k){delete this.attributes[k];}
  addEventListener(k,fn){this.events[k]=fn;}
  append(el){this.children.push(el);el.parent=this;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
  replaceChildren(){this.children=[];}scrollIntoView(){} requestSubmit(){submitted++;this.events.submit();}
  contains(el){return el===this;}
  fire(type,extra={}){const event={preventDefault(){this.prevented=true;},...extra};this.events[type]?.(event);return event;}
}
const nodes=Object.fromEntries(['googleQuery','googleSearch','googleSuggestions','googleSearchStatus'].map(id=>[id,new Element()]));
const head=new Element(),document={head,activeElement:nodes.googleQuery,getElementById:id=>nodes[id],createElement:()=>new Element(),addEventListener(){}};
const window={};
vm.runInNewContext(fs.readFileSync(__dirname+'/search-suggestions.js','utf8'),{document,window,navigator:{language:'en-US'},URL,URLSearchParams,console,setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;},clearTimeout:id=>timers.delete(id)});
function flush(ms){for(const [id,t]of [...timers])if(t.ms===ms){timers.delete(id);t.fn();}}
function type(text){nodes.googleQuery.value=text;nodes.googleQuery.fire('input');flush(200);}
function deliver(values){const name=Object.keys(window.dashboardSearchCallbacks).at(-1);window.dashboardSearchCallbacks[name]([nodes.googleQuery.value,values]);}
const input=nodes.googleQuery,list=nodes.googleSuggestions;
type('sea');assert.equal(head.children.length,1);assert.ok(head.children[0].src.includes('client=chrome'));
const oldCallback=Object.values(window.dashboardSearchCallbacks)[0];
type('seattle');oldCallback(['sea',['old response']]);assert.equal(list.hidden,true);
deliver(['seattle weather','seattle mariners','seattle weather','<img onerror=alert(1)>']);
assert.equal(list.children.length,3);assert.equal(list.hidden,false);assert.equal(list.children[2].textContent,'<img onerror=alert(1)>');
input.fire('keydown',{key:'ArrowDown'});assert.equal(input.attributes['aria-activedescendant'],'googleSuggestion-0');
input.fire('keydown',{key:'ArrowDown'});input.fire('keydown',{key:'Enter'});assert.equal(input.value,'seattle mariners');assert.equal(submitted,1);assert.equal(list.hidden,true);
type('music');deliver(['music lessons']);list.children[0].fire('click');assert.equal(input.value,'music lessons');assert.equal(submitted,2);
type('pending');const pending=Object.values(window.dashboardSearchCallbacks)[0];input.fire('keydown',{key:'Escape'});pending(['pending',['late suggestion']]);assert.equal(list.hidden,true);
input.fire('compositionstart');type('unfinished');assert.equal(head.children.length,0);input.fire('compositionend');flush(200);assert.equal(head.children.length,1);deliver(['finished']);
type('offline');flush(5000);assert.equal(list.hidden,true);assert.ok(nodes.googleSearchStatus.textContent.includes('Press Enter'));
type('');assert.equal(head.children.length,0);assert.equal(input.attributes['aria-expanded'],'false');
console.log('PASS: Google endpoint, debounce, stale-response rejection, text-safe rendering, keyboard and click search, Escape, IME, timeout, and empty input.');
