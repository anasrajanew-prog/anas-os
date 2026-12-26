const $=s=>document.querySelector(s),D=ANAS.editions,keys=Object.keys(D),root=document.documentElement;
let cur='aurora',vm=null,vmUp=false,side=0;
// ---- editions: the taskbar changes the whole page, and the running system too ----
for(const k of keys){
  const b=document.createElement('button');b.type='button';b.dataset.k=k;b.setAttribute('role','radio');b.innerHTML=`<img src="img/${k}.svg" alt="${D[k].name}"><span aria-hidden="true">${D[k].name}</span>`;b.onclick=()=>pick(k);$('#picker').append(b);
  const d=D[k],ready=!!(ANAS.isoBase!=null&&d.iso),e=document.createElement('article');e.className='ed';e.id='ed-'+k;e.style.cssText=`--s:${d.surf[1]};--l:${d.surf[4]};--k:${d.btn};--f:${d.dark?'#f4f4fa':'#17202b'}`;
  e.innerHTML=`<img class="pic" src="img/${k}-shot.webp" alt="The ${d.name} desktop" loading="lazy" width="1280" height="800"><div class="in"><h3>${d.name}</h3><p>${d.tag}</p><ul>${d.has.map(x=>`<li>${x}</li>`).join('')}</ul>${ready?`<a class="btn" href="${ANAS.isoBase+d.iso.file}" download>Download (${d.iso.size})</a><p class="meta">Check code (SHA-256): <code>${d.iso.sha256}</code></p>`:`<a class="btn" aria-disabled="true">Download coming soon</a>`}</div>`;$('#list').append(e);
}
function pick(k,first){
  cur=k;const d=D[k],s=d.surf,dark=d.dark,v={a:d.ramp[0],b:k=='black'?'#d8d8de':d.ramp[1],c:d.ramp[2],btn:d.btn,bg:s[0],card:s[1],line:s[4],fg:dark?'#f4f4fa':'#17202b',dim:dark?'#bdbccb':'#4a5866',panel:d.panel,hero:dark?'#fff':'#10243a',veil:dark?'rgba(8,8,16,.72)':'rgba(255,255,255,.72)',strip:k=='rainbow'?'linear-gradient(90deg,#ff4d6d,#ff9f1c,#ffd23f,#38d977,#3ddcff,#7c6cff,#ff5fd2)':k=='gamer'?'linear-gradient(90deg,#ff2e63,#ff7a18,#ffe14d)':'transparent'};
  for(const n in v)root.style.setProperty('--'+n,v[n]);root.style.colorScheme=dark?'dark':'light';
  const next=side?$('#wallA'):$('#wallB'),old=side?$('#wallB'):$('#wallA');side^=1;next.onload=()=>{next.classList.add('on');old.classList.remove('on')};next.src=`img/${k}-wall.webp`;
  $('#heroShot').src=`img/${k}-shot.webp`;$('#heroShot').alt=`The ${d.name} desktop`;$('#favicon').href=`img/${k}.svg`;document.querySelectorAll('.edLogo').forEach(i=>i.src=`img/${k}.svg`);$('#vmTitle').textContent='Anas OS '+d.name;
  if(!vm)$('#vmScreen').style.backgroundImage=`url(img/${k}-shot.webp)`;$('[data-iso]').href='#ed-'+k;
  document.querySelectorAll('#picker button').forEach(b=>{const on=b.dataset.k==k;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1});
  if(!first){try{localStorage.anas=k}catch{}}if(vmUp)say('edition '+k);
}
$('#picker').onkeydown=e=>{const m={ArrowRight:1,ArrowLeft:-1}[e.key];if(!m)return;const k=keys[(keys.indexOf(cur)+m+keys.length)%keys.length];pick(k);$(`#picker [data-k=${k}]`).focus()};
let saved;try{saved=localStorage.anas}catch{}pick(D[saved]?saved:'aurora',true);
const tick=()=>{const n=new Date;$('#clock').textContent=n.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});$('#date').textContent=n.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})};tick();setInterval(tick,5000);

// ---- the real system, running in the page ----
const V=ANAS.vm;$('#vmSize').textContent=Math.round(V.bytes/1e6)+' MB';
const say=t=>vm&&vm.serial0_send(t+'\n');
async function load(){ // fetch the saved system in pieces, showing progress
  const out=new Uint8Array(V.bytes);let got=0,at=[],n=0;V.parts.forEach(p=>{at.push(n);n+=p.size});const q=V.parts.map((p,i)=>i);
  await Promise.all([0,1,2].map(async()=>{while(q.length){const i=q.shift(),r=await fetch('vm/'+V.parts[i].file);if(!r.ok)throw Error('Could not download '+V.parts[i].file);let o=at[i];const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,o);o+=value.length;got+=value.length;$('#vmBar').value=got/V.bytes*100}}}));
  if(got!=V.bytes)throw Error('The download was cut short');return out.buffer}
async function start(){
  const b=$('#vmStart'),n=$('#vmNote');b.hidden=true;$('#vmBar').hidden=false;n.textContent='Downloading Anas OS…';
  try{
    if(!window.V86)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vm/libv86.js';s.onload=ok;s.onerror=()=>no(Error('Could not load the player'));document.head.append(s)});
    const state=await load();n.textContent='Turning on…';
    vm=new V86({wasm_path:'vm/v86.wasm',memory_size:V.memory,vga_memory_size:8<<20,screen_container:$('#vmScreen'),bios:{url:'vm/seabios.bin'},vga_bios:{url:'vm/vgabios.bin'},hda:{url:'vm/disk/d.img.zst',async:true,size:V.disk,use_parts:true,fixed_chunk_size:V.chunk},initial_state:{buffer:state},autostart:true,disable_speaker:true});
    window.anasVM=vm;
    await new Promise(r=>vm.add_listener('emulator-started',r));
    vmUp=true;$('#vmCover').hidden=true;$('#vmScreen').style.backgroundImage='none';$('#vmApps').hidden=$('#vmFull').hidden=$('#vmReset').hidden=false;
    const z=new Date;say('time '+Math.round(z/1000-z.getTimezoneOffset()*60));if(cur!='aurora')say('edition '+cur);focusVM(true);
  }catch(e){vm=null;n.textContent=e.message+'. Check your internet and try again.';b.hidden=false;b.textContent='Try again';$('#vmBar').hidden=true}
}
// keys go to Anas OS only while its screen is selected, so the page still scrolls normally
let has=false;const focusVM=on=>{has=on;vm&&(vm.keyboard_set_enabled(on));$('#vmWindow').style.outline=on?'2px solid var(--btn)':'none'};
document.addEventListener('pointerdown',e=>focusVM(!!vm&&$('#vmScreen').contains(e.target)));
$('#vmStart').onclick=start;$('#vmReset').onclick=()=>location.reload();$('#vmFull').onclick=()=>{$('#vmScreen').requestFullscreen();focusVM(true)};
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>say('open '+b.dataset.open));
