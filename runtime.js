
window.React={createRef:()=>({current:null})};
class DCLogic{constructor(p){this.state=undefined;this.props=p||{};} setState(o){this.state=Object.assign({},this.state||{},o);window.__render();} forceUpdate(){window.__render();}}
function get(o,path){return path.split('.').reduce((a,k)=>a==null?a:a[k],o)}
function tr(node,scope,parent){
 if(node.nodeType===3){parent.appendChild(document.createTextNode(node.textContent.replace(/\{\{\s*([^}]+?)\s*\}\}/g,(m,p)=>{const v=get(scope,p);return v==null?'':v})));return}
 if(node.nodeType!==1)return;
 const tag=node.tagName.toLowerCase();
 if(tag==='sc-if'){const v=get(scope,node.getAttribute('value').replace(/\{\{\s*|\s*\}\}/g,''));if(v)for(const c of node.childNodes)tr(c,scope,parent);return}
 if(tag==='sc-for'){const list=get(scope,node.getAttribute('list').replace(/\{\{\s*|\s*\}\}/g,''))||[];const as=node.getAttribute('as');list.forEach((it,i)=>{const sc=Object.create(scope);sc[as]=it;sc.$index=i;for(const c of node.childNodes)tr(c,sc,parent)});return}
 const isSvg=node.namespaceURI==='http://www.w3.org/2000/svg';
 const el=isSvg?document.createElementNS('http://www.w3.org/2000/svg',node.localName):document.createElement(tag);
 for(const a of node.attributes){let n=a.name,v=a.value;const m=v.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
  if(n==='ref'&&m){const r=get(scope,m[1]);if(r)r.current=el;continue}
  if(/^on/i.test(n)&&m){const f=get(scope,m[1]);const ev=n.toLowerCase()==='onchange'?'input':n.slice(2).toLowerCase();if(f)el.addEventListener(ev,f);continue}
  if(m){const val=get(scope,m[1]);el.setAttribute(n,val==null?'':val);if(tag==='textarea'&&n==='value')el.value=val;continue}
  v=v.replace(/\{\{\s*([^}]+?)\s*\}\}/g,(mm,p)=>{const x=get(scope,p);return x==null?'':x});el.setAttribute(n,v)}
 for(const c of node.childNodes)tr(c,scope,el);
 parent.appendChild(el)}
window.__boot=function(){
 const inst=new Component();let mounted=false;window.__inst=inst;
 window.__render=()=>{const root=document.getElementById('root');const act=document.activeElement&&document.activeElement.tagName==='INPUT';const vals=inst.renderVals();
  const saved=[...root.querySelectorAll('canvas')];
  root.innerHTML='';const t=document.createElement('template');t.innerHTML=window.__tpl;for(const c of t.content.childNodes)tr(c,vals,root);
  if(saved.length){const nw=[...root.querySelectorAll('canvas')];nw.forEach((c,i)=>{if(saved[i]){c.replaceWith(saved[i]);}});
   const refs=[inst.fxBadge,inst.fxOrb,inst.fxFlow];saved.forEach((c,i)=>{if(refs[i])refs[i].current=c});}
  if(act){const i=root.querySelector('input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}
  if(!mounted){mounted=true;inst.componentDidMount&&inst.componentDidMount();}};
 window.__render();};
