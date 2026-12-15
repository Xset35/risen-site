'use strict';
const $=selector=>document.querySelector(selector);
// The editor updates the archive inside the template. It stays inert until a story is shown.
const news = Array.from($('#news-source').content.querySelectorAll('article'), article => {
  const photo = article.querySelector('img');
  return {
    title: article.querySelector('h3').textContent,
    date: article.querySelector('time').textContent,
    blocks: Array.from(article.querySelectorAll('p,h4'), node => ({
      tag: node.localName === 'h4' ? 'h2' : 'p', text: node.textContent
    })),
    image: photo.getAttribute('src'),
    alt: photo.alt
  };
});
const groups = Array.from($('#world-source').content.querySelectorAll('.rule-group'), section => ({
  id: section.id,
  title: section.querySelector('summary span').textContent,
  rows: Array.from(section.querySelectorAll('dl > div'), row => {
    const dt=row.querySelector('dt'), dd=row.querySelector('dd');
    return { key:dt.textContent, value:dd.textContent, shortKey:dt.dataset.short, shortValue:dd.dataset.short };
  })
}));
const {mods}=window.risenCatalog;
const noun = new Intl.PluralRules('ru').select(mods.length);
$('#mod-count').textContent = 'Все ' + mods.length + ' ' + ({one:'мод',few:'мода',many:'модов'})[noun];
const picks=['project-z','stashnet','BdubsVehicles'];
const routeOrder=[...picks.map(id=>mods.find(m=>m.id===id)).filter(Boolean),...mods.filter(m=>!picks.includes(m.id))];
const fold=x=>x.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const arrow=icon('arrow');
const link=(key,title)=>'<a class="link" href="#'+key+'">'+title+' '+arrow+'</a>';
const topic=t=>'<details><summary>'+esc(t.title)+'</summary><p>'+esc(t.description)+'</p>'+t.tips.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>';
const nameOf=m=>m.id==='stashnet'?'StashNet':m.title;
const image=(src,alt='')=>'<img alt="'+esc(alt)+'" src="'+esc(src)+'" decoding="async">';
const covers = new Map([
 ['assets/news/no-drift-stashnet.webp','story scene0'],
 ['assets/news/quest-wheel.webp','story scene1'],
 ['assets/news/backpacks-192.webp','story scene2'],
 ['assets/news/blood-moon-hordes.webp','tower'],
 ['assets/stashnet.jpg','scene1']
]);
function picture(n){
  const story = news[n];
  const cover = covers.get(story.image.split('?')[0]);
  return cover ? '<div class="slice '+cover+'"></div>' : image(story.image,story.alt);
}
function modpic(m){
 const i=picks.indexOf(m.id);
 return i>=0?'<div class="slice scene'+i+'"></div>':image(m.image);
}
function headline(i){
 const n=news[i];
 return '<a class="headline" href="#article/'+i+'"><div class="thumb">'+picture(i)+'</div><div><time>'+esc(n.date)+'</time><b>'+esc(n.title).replace(' и музыка в /shop',' и музыка в /shop')+'</b></div>'+arrow+'</a>';
}
const lead = $('.lead');
lead.insertAdjacentHTML('afterbegin',picture(0));
lead.querySelector('time').textContent = news[0].date;
lead.querySelector('h3').textContent = news[0].title;
// Keep the three illustrated stories on the launch page. New releases take priority.
const featured = news[0].image.split('?')[0] === 'assets/news/no-drift-stashnet.webp'
 ? news.flatMap((n,i) => i && covers.has(n.image.split('?')[0]) ? [i] : [])
 : news.slice(1).map((_,i) => i+1);
$('#feed').innerHTML=featured.slice(0,3).map(headline).join('');

function accordion(s){
 s.addEventListener('toggle',()=>{if(s.open) for(const node of s.parentNode.querySelectorAll('details'))if(s!==node)node.open=false});
}
document.querySelectorAll('#questions details').forEach(accordion);
const empty='<p class="empty">Совпадений нет. Попробуй другой запрос.</p>';
const side=(t,n,k,active)=>'<button class="side'+(active?' selected':'')+'" data-index="'+k+'">'+esc(t)+' <small>'+n+'</small></button>';
let group=0;
function useSelect(id,labels,value,fn){
 const buttons=$('#'+id);
 let picker=$('#'+id+'Select');
 if(!picker){
   picker=document.createElement('select');picker.id=id+'Select';picker.className='pickGroup';
   picker.setAttribute('aria-label',id==='groups'?'Раздел настроек':'Категория модов');
   buttons.before(picker);
 }
 picker.innerHTML=labels.map((label,i)=>'<option value="'+i+'">'+esc(label)+'</option>').join('');
 picker.value=String(value);
 picker.onchange=()=>fn(Number(picker.value));
}
const narrowRules = matchMedia('(max-width:425px)');
function ruleRow({key,value,shortKey,shortValue}){
 if(narrowRules.matches){
  key=shortKey||key;
  value=shortValue||value;
 }
 return '<div><dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd></div>';
}
function world(){
 const q=fold($('#rulesearch').value);
 const words=q.split(/\s+/);
 const show=groups.map(g=>g.rows.filter(r=>{
  const text=fold([g.title,r.key,r.value,r.shortKey,r.shortValue].join(' '));
  return words.every(w=>text.includes(w));
 }));
 $('#groups').innerHTML=groups.map((g,i)=>side(g.title,show[i].length,i,!q&&group===i)).join('');
 useSelect('groups',groups.map(g=>g.title+'  ·  '+g.rows.length),group,i=>{group=i;$('#rulesearch').value='';world()});
 $('#params').innerHTML=groups.map((g,i)=>!show[i].length||(!q&&group!==i)?'':'<section><h3>'+esc(g.title)+'</h3><dl>'+show[i].map(ruleRow).join('')+'</dl></section>').join('')||empty;
}
const capacity = groups[0].rows.find(r => r.key === 'Мест на сервере');
$('#server-status').addEventListener('server-capacity', event => {
  if (capacity && capacity.value !== String(event.detail)) {
    capacity.value = String(event.detail);
    if (!$('#world').hidden) world();
  }
});
narrowRules.addEventListener('change',()=>{if(!$('#world').hidden)world()});
$('#rulesearch').oninput=world;
$('#groups').onclick=e=>{const b=e.target.closest('button');if(b){group=+b.dataset.index;$('#rulesearch').value='';world();}};
let category=0;
const categories=['Все моды',...new Set(mods.flatMap(m=>[m.category,...(m.topics||[]).map(t=>t.category)]).sort((a,b)=>a.localeCompare(b,'ru')))];
const tagged=(m,i)=>!i||m.category===categories[i]||m.topics?.some(t=>t.category===categories[i]);
function catalog(){
 const q=fold($('#filter').value);
 const matches=m=>fold([m.title,m.category,m.description,m.id].join(' ')).includes(q);
 const base=routeOrder.filter(m=>matches(m)||m.topics?.some(matches));
 const list=base.filter(m=>tagged(m,category));
 $('#categories').innerHTML=categories.map((t,i)=>side(t,base.filter(m=>tagged(m,i)).length,i,category===i)).join('');
 useSelect('categories',categories,category,i=>{category=i;catalog()});
 $('#found').textContent=list.length+' из '+mods.length;
 $('#modlist').innerHTML=list.map(m=>'<a class="modrow" href="#mod/'+encodeURIComponent(m.id)+'"><div class="thumb">'+modpic(m)+'</div><div><small>'+esc(m.category)+'</small><b>'+esc(nameOf(m))+'</b></div>'+arrow+'</a>').join('')||empty;
}
$('#categories').onclick=e=>{const b=e.target.closest('button');if(b){category=+b.dataset.index;catalog()}};
$('#filter').oninput=catalog;
function archive(){
 const q=fold($('#findnews').value);
 $('#archivelist').innerHTML=news.map((n,i)=>fold(n.title+' '+n.date+' '+n.blocks.map(b=>b.text).join(' ')).includes(q)?headline(i):'').join('')||empty;
}
$('#findnews').oninput=archive;
function details(isMod,id){
 const entry=isMod?mods.find(m=>m.id===id):news[Number(id)];
 if(!entry)return false;
 const c=isMod?'catalog':'archive';
 const label=isMod?'Каталог модов':'Все обновления';
 const h=isMod?entry.category:entry.date;
 const art=isMod?modpic(entry):picture(+id);
 const links=isMod?routeOrder.filter(m=>m!==entry).sort((a,b)=>Number(b.category===entry.category)-Number(a.category===entry.category)).slice(0,3).map(m=>'<a href="#mod/'+encodeURIComponent(m.id)+'"><div class="thumb">'+modpic(m)+'</div><b>'+esc(nameOf(m))+'</b></a>').join(''):news.map((n,i)=>i).filter(i=>i!==+id).slice(0,3).map(headline).join('');
 const content=isMod?'<p>'+esc(entry.description)+'</p><ul>'+entry.tips.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'+(entry.topics?'<div class="topics"><h3>Что входит в мод</h3>'+entry.topics.map(topic).join('')+'</div>':''):entry.blocks.map(({tag,text})=>'<'+tag+'>'+esc(text)+'</'+tag+'>').join('');
 $('#detail').innerHTML='<a class="back" href="#'+c+'">← '+label+'</a><div class="read"><section><div class="illustration">'+art+'</div><div class="eyebrow">'+esc(h)+'</div><h1>'+esc(entry.title)+'</h1>'+content+'</section><aside><h3>'+(isMod?'Другие моды':'Другие обновления')+'</h3>'+links+link(c,label)+'</aside></div>';
 return true;
}
const dialog = $('dialog');
const blockIds=['home','world','catalog','archive','detail'];
function route(){
 let [key,id]=location.hash.slice(1).split('/');
 if(!key||key==='top'||key==='main') key='home';
 if(key==='server') key='world';
 if(key==='open-catalog'||key==='catalog-dialog') key='catalog';
 if(key==='server-address'||key==='copy-address') key='start';
 if(key==='featured') key='mods';
 if(key==='antivirus') {
   key='start';
   if(!dialog.open) dialog.showModal();
 } else if(dialog.open) dialog.close();
 if(id){try{id=decodeURIComponent(id)}catch{id=''}}
 const isMod=key==='mod';
 let panel=blockIds.includes(key)?key:'home';
 if((isMod||key==='article')&&details(isMod,id))panel='detail';
 if(panel==='catalog')catalog();
 if(panel==='world'){
   if(id){
     group=Math.max(0,groups.findIndex(g=>g.id===id));
     $('#rulesearch').value='';
   }
   world();
 }
 if(panel==='archive')archive();
 blockIds.forEach(p=>$('#'+p).hidden=p!==panel);
 const active=({mods:'catalog',mod:'catalog',archive:'news',article:'news'})[key]||key;
 for(const node of document.querySelectorAll('nav a')){
 if(node.hash==='#'+active)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
 }
 document.title='RISEN — '+(panel==='home'?'7 Days to Die':document.getElementById(panel).querySelector('h1')?.textContent||'7 Days to Die');
 const section=panel==='home'&&['mods','start','news','faq','community','bug-report'].includes(key)&&document.getElementById(key);
 if(section)section.scrollIntoView();else window.scrollTo(0,0);
}
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('hashchange',route);route();window.addEventListener('load',()=>requestAnimationFrame(route),{once:true});
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const {left, right, top, bottom}=dialog.getBoundingClientRect();
 if(event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom)dialog.close();
});
dialog.addEventListener('close',()=>{
 if(location.hash==='#antivirus')history.replaceState(null,'','#start');
});
for(const node of document.querySelectorAll('[data-install]')) node.onclick=()=>dialog.showModal();
$('#close').onclick=$('#cancel').onclick=()=>dialog.close();
function menu(show){$('#menu').classList.toggle('open',show);$('#toggle').setAttribute('aria-expanded',String(show));$('#toggle').setAttribute('aria-label',show?'Закрыть меню':'Открыть меню')}
$('#toggle').onclick=()=>menu(!$('#menu').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#toggle'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#menu').classList.contains('open')){menu(false);$('#toggle').focus()}});
for(const node of document.querySelectorAll('.ip'))node.onclick=async()=>{
 const t=$('#toast'),s=node.querySelector('span');
 try{await navigator.clipboard.writeText(s.textContent);t.textContent='Адрес скопирован'}
 catch{const r=document.createRange();r.selectNodeContents(s);getSelection().removeAllRanges();getSelection().addRange(r);t.textContent='Адрес выделен для копирования'}
 t.hidden=false;clearTimeout(t.timer);t.timer=setTimeout(()=>t.hidden=true,2000);
};

const releaseButtons = [...document.querySelectorAll("a[data-download]")];
const playerDownload = new URL(releaseButtons[0].href);
const releaseInfoUrl = new URL("latest.json", playerDownload);
const releaseRefreshMs = 60 * 1000;
let lastReleaseCheck = -Infinity;
let checkingRelease = false;

async function refreshRelease() {
  const now = performance.now();
  if (document.hidden || checkingRelease || now - lastReleaseCheck < releaseRefreshMs) return;
  lastReleaseCheck = now;
  checkingRelease = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    // Pages can cache the manifest for ten minutes. Share one fresh URL per refresh interval.
    releaseInfoUrl.searchParams.set("t", String(Math.floor(Date.now() / releaseRefreshMs)));
    const response = await fetch(releaseInfoUrl, {
      cache: "no-cache", credentials: "omit", signal: controller.signal
    });
    if (!response.ok) return;
    const {version, size} = await response.json();
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version) ||
        !Number.isSafeInteger(size) || size <= 0) return;

    const url = new URL(playerDownload);
    url.searchParams.set("v", version);
    for (const link of releaseButtons) link.href = url.href;
    const megabytes = (size / 1048576).toLocaleString("ru-RU", {maximumFractionDigits: 1});
    $("#file-info").textContent = " · " + megabytes + " МБ";
  } catch {
    // The permanent download link also works without the version label.
  } finally {
    clearTimeout(timeout);
    checkingRelease = false;
  }
}
refreshRelease();
document.addEventListener("visibilitychange", refreshRelease);
window.addEventListener("pageshow", refreshRelease);
window.setInterval(refreshRelease, releaseRefreshMs);
