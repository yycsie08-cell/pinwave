
window.React={createRef:()=>({current:null})};
class DCLogic{constructor(p){this.state=undefined;this.props=p||{};} setState(o){this.state=Object.assign({},this.state||{},o);window.__render();} forceUpdate(){window.__render();}}
function get(o,path){return path.split('.').reduce((a,k)=>a==null?a:a[k],o)}
/* 事件：每個元素只掛一個固定的監聽器，重畫時只更新它指向的函式（元素不會被換掉） */
function on(el,ev,f){const h=el.__h||(el.__h={});if(!(ev in h))el.addEventListener(ev,function(e){const g=this.__h[ev];if(g)g.call(this,e)});h[ev]=f}
function tr(node,scope,parent){
 if(node.nodeType===3){parent.appendChild(document.createTextNode(node.textContent.replace(/\{\{\s*([^}]+?)\s*\}\}/g,(m,p)=>{const v=get(scope,p);return v==null?'':v})));return}
 if(node.nodeType!==1)return;
 const tag=node.tagName.toLowerCase();
 if(tag==='sc-if'){const v=get(scope,node.getAttribute('value').replace(/\{\{\s*|\s*\}\}/g,''));if(v)for(const c of node.childNodes)tr(c,scope,parent);return}
 if(tag==='sc-for'){const list=get(scope,node.getAttribute('list').replace(/\{\{\s*|\s*\}\}/g,''))||[];const as=node.getAttribute('as');list.forEach((it,i)=>{const sc=Object.create(scope);sc[as]=it;sc.$index=i;for(const c of node.childNodes)tr(c,sc,parent)});return}
 const isSvg=node.namespaceURI==='http://www.w3.org/2000/svg';
 const el=isSvg?document.createElementNS('http://www.w3.org/2000/svg',node.localName):document.createElement(tag);
 for(const a of node.attributes){let n=a.name,v=a.value;const m=v.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
  if(n==='ref'&&m){const r=get(scope,m[1]);if(r){r.current=el;el.__ref=r}continue}
  if(/^on/i.test(n)&&m){const f=get(scope,m[1]);const ev=n.toLowerCase()==='onchange'?'input':n.slice(2).toLowerCase();if(f)on(el,ev,f);continue}
  if(m){const val=get(scope,m[1]);el.setAttribute(n,val==null?'':val);if(n==='value'){el.__bv=1;if(tag==='textarea')el.value=val==null?'':val}continue}
  v=v.replace(/\{\{\s*([^}]+?)\s*\}\}/g,(mm,p)=>{const x=get(scope,p);return x==null?'':x});el.setAttribute(n,v)}
 for(const c of node.childNodes)tr(c,scope,el);
 parent.appendChild(el)}
/* 只改有變的地方（不整個重建），這樣游標、捲動位置、滑鼠按下中的元素都不會被換掉 */
function same(a,b){if(a.nodeType!==b.nodeType)return false;if(a.nodeType!==1)return true;return a.nodeName===b.nodeName&&a.namespaceURI===b.namespaceURI&&a.__ref===b.__ref}
function morphKids(L,N){let lc=L.firstChild;const kids=[...N.childNodes];
 for(const n of kids){let m=lc;
  if(n.__ref){while(m&&!same(m,n))m=m.nextSibling}else if(m&&!same(m,n))m=null;
  if(m){while(lc!==m){const nx=lc.nextSibling;L.removeChild(lc);lc=nx}morph(m,n);lc=m.nextSibling}
  else L.insertBefore(n,lc)}
 while(lc){const nx=lc.nextSibling;L.removeChild(lc);lc=nx}}
function morph(L,n){
 if(n.nodeType!==1){if(L.data!==n.data)L.data=n.data;return}
 for(const a of n.attributes){if(L.getAttribute(a.name)!==a.value)L.setAttribute(a.name,a.value)}
 for(const a of [...L.attributes]){if(L.tagName==='CANVAS'&&(a.name==='width'||a.name==='height'))continue;if(!n.hasAttribute(a.name))L.removeAttribute(a.name)}
 const nh=n.__h||{};for(const k in nh)on(L,k,nh[k]);if(L.__h)for(const k in L.__h)if(!(k in nh))L.__h[k]=null;
 if(n.__ref){n.__ref.current=L;L.__ref=n.__ref}
 if(n.__bv&&(L.tagName==='INPUT'||L.tagName==='TEXTAREA')&&L.value!==n.value)L.value=n.value;
 if(n.tagName!=='TEXTAREA')morphKids(L,n)}
window.__boot=function(){
 const inst=new Component();let mounted=false;window.__inst=inst;
 window.__render=()=>{const root=document.getElementById('root');const vals=inst.renderVals();
  const nr=document.createElement('div');const t=document.createElement('template');t.innerHTML=window.__tpl;for(const c of t.content.childNodes)tr(c,vals,nr);
  morphKids(root,nr);
  if(!mounted){mounted=true;inst.componentDidMount&&inst.componentDidMount();}};
 window.__render();};
