// 서버 없이 실행되는 체험판. 실제 서비스에서는 로그인, 사진 저장, 검수를 서버에서 처리합니다.
const $ = id => document.getElementById(id);
const KEY = 'green-class-v1';
const CLASSROOMS = Array.from({ length: 8 }, (_, i) => `1학년 ${i + 1}반`);
const ACTIONS = {
  cup: { name: '텀블러 사용', points: 20, items: 1, carbon: .05 },
  reuse: { name: '다회용품 사용', points: 30, items: 1, carbon: .03 },
  recycle: { name: '분리배출', points: 10, items: 0, carbon: .02 }
};
let state = { records: [], classroom: '1학년 1반' }, period = 'week', toastTimer;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && Array.isArray(saved.records)) state = saved;
} catch { notify('저장된 기록을 읽지 못했어요. 새로 시작합니다.'); }
function notify(message) {
  $('toast').textContent = message; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500);
}
function save(next) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); state = next; render(); return true; }
  catch { notify('저장 공간이 부족하거나 저장이 차단됐어요. 변경을 저장하지 못했습니다.'); return false; }
}
function day(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function previousDay(value) { const d = new Date(value+'T12:00:00'); d.setDate(d.getDate()-1); return day(d); }
function calculate() {
  const approved = state.records.filter(r => r.status === 'approved').sort((a,b)=>a.created-b.created);
  const days = [...new Set(approved.map(r => r.day))].sort(), streaks = {};
  days.forEach((d,i) => streaks[d] = i && previousDay(d) === days[i-1] ? streaks[days[i-1]]+1 : 1);
  const missions = new Set(), daily = new Set();
  const entries = approved.map(r => {
    let points = ACTIONS[r.action].points;
    if (r.action === 'cup' && !missions.has(r.day)) { points += 10; missions.add(r.day); }
    if (!daily.has(r.day)) { if (streaks[r.day] % 3 === 0) points += 20; daily.add(r.day); }
    return {...r, earned: points};
  });
  const today = day(), yesterday = previousDay(today);
  return {entries, missions, streak: streaks[today] || streaks[yesterday] || 0, points: entries.reduce((s,r)=>s+r.earned,0)};
}
function render() {
  const data = calculate(), p = data.points;
  const level = p>=500 ? 3 : p>=200 ? 2 : p>=50 ? 1 : 0;
  const stages = ['씨앗','새싹','나무','숲'], targets = [50,200,500,500];
  $('stage-badge').textContent = `LEVEL ${level+1} · ${stages[level]}`;
  $('plant').textContent = ['🌰','🌱','🌳','🌳🌲🌳'][level];
  $('plant').style.fontSize = level === 3 ? '76px' : '110px';
  $('tree-title').textContent = ['모든 숲은 작은 씨앗에서','너의 실천으로 새싹이 돋았어!','멋진 나무로 자라고 있어!','우리가 만든 초록빛 숲'][level];
  $('tree-next').textContent = level === 3 ? '숲이 완성됐어요. 다음 실천도 함께해요!' : `${targets[level]-p}P를 더 모으면 ${stages[level+1]}으로 자라요.`;
  $('points').textContent = `${p.toLocaleString()} P`;
  $('growth').max = targets[level]; $('growth').value = Math.min(p,targets[level]);
  $('count').textContent = `${data.entries.length} 회`;
  $('items').textContent = `${data.entries.reduce((s,r)=>s+ACTIONS[r.action].items,0)} 개`;
  $('carbon').textContent = `${data.entries.reduce((s,r)=>s+ACTIONS[r.action].carbon,0).toFixed(2)} kg`;
  $('streak').textContent = `${data.streak} 일 🔥`;
  $('mission-state').textContent = data.missions.has(day()) ? '완료 ✓' : '+10P';
  $('streak-state').textContent = `${data.streak}일 연속`;
  $('class').value = state.classroom;
  renderRanking(data.entries); renderRecords(data.entries);
}
function renderRanking(entries) {
  const start = new Date(); start.setHours(0,0,0,0);
  if (period === 'week') start.setDate(start.getDate()-((start.getDay()+6)%7)); else start.setDate(1);
  const end = new Date(start);
  if (period === 'week') end.setDate(end.getDate()+6); else end.setMonth(end.getMonth()+1,0);
  $('season').textContent = `${start.getMonth()+1}.${start.getDate()} ~ ${end.getMonth()+1}.${end.getDate()} 시즌`;
  const ranks = CLASSROOMS.map(name=>({name, points:entries.filter(r=>r.classroom===name&&r.created>=+start&&r.created<=Date.now()).reduce((s,r)=>s+r.earned,0)})).sort((a,b)=>b.points-a.points);
  $('rankings').replaceChildren();
  ranks.forEach((r,i)=>{
    const row = document.createElement('div'); row.className = 'rank'+(r.name===state.classroom?' mine':'');
    row.innerHTML = `<b>${['🥇','🥈','🥉'][i] || `${i + 1}위`}</b><span>${r.name}${r.name===state.classroom?'<em>우리 반</em>':''}</span><b>${r.points.toLocaleString()} P</b>`;
    $('rankings').append(row);
  });
}
function renderRecords(entries) {
  $('records').replaceChildren();
  if (!state.records.length) { $('records').innerHTML = '<div class="empty">🌿 아직 기록이 없어요. 오늘의 첫 실천을 남겨보세요!</div>'; return; }
  [...state.records].reverse().forEach(r=>{
    const row=document.createElement('div'); row.className='record';
    const img=document.createElement('img'); img.src=r.image; img.alt=ACTIONS[r.action].name+' 인증 사진';
    const detail=document.createElement('div'); detail.className='detail';
    const title=document.createElement('h3'); title.textContent=ACTIONS[r.action].name;
    const date=document.createElement('p'); date.textContent=`${r.day} · ${r.classroom}`;
    detail.append(title,date); row.append(img,detail);
    const status=document.createElement('span'); status.className='state';
    status.textContent=r.status==='approved'?`승인 · +${entries.find(e=>e.id===r.id)?.earned||0}P`:r.status==='reported'?'신고됨 · 점수 제외':'확인 대기';
    row.append(status);
    function button(text,action,cls='') { const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.onclick=()=>action();row.append(b); }
    if(r.status==='pending') button('승인',()=>updateStatus(r.id,'approved'),'approve');
    if(r.status!=='reported') button('신고',()=>updateStatus(r.id,'reported'));
    if(r.status==='reported') button('재검토',()=>updateStatus(r.id,'pending'));
    button('삭제',()=>{if(confirm('이 인증을 삭제할까요? 관련 점수도 다시 계산됩니다.'))save({...state,records:state.records.filter(x=>x.id!==r.id)});});
    $('records').append(row);
  });
}
function updateStatus(id,status) {
  if (save({...state,records:state.records.map(r=>r.id===id?{...r,status}:r)})) notify(status==='approved'?'인증 완료! 나무에 초록 에너지가 쌓였어요.':status==='reported'?'신고한 인증의 점수가 제외됐어요.':'다시 확인 대기로 변경했어요.');
}
let previewUrl;
$('photo').addEventListener('change',()=>{
  const file=$('photo').files[0];
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  $('preview').hidden=true; $('photo-label').hidden=false;
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){notify('5MB 이하의 JPG, PNG, WEBP 사진을 선택해주세요.');$('photo').value='';return;}
  previewUrl=URL.createObjectURL(file);$('preview').src=previewUrl;$('preview').hidden=false;$('photo-label').hidden=true;
});
async function shrink(file) {
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();return canvas.toDataURL('image/jpeg',.7);
}
$('proof-form').addEventListener('submit',async event=>{
  event.preventDefault();const file=$('photo').files[0];if(!file)return;
  $('submit').disabled=true;
  try {
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
    if(state.records.some(r=>r.hash===hash)){notify('이미 등록한 사진이에요. 새로운 실천 사진을 올려주세요.');return;}
    if(state.records.length>=60){notify('체험판은 인증 60개까지 저장해요. 이전 기록을 삭제해주세요.');return;}
    const image=await shrink(file);
    const action=document.querySelector('input[name="action"]:checked').value;
    const record={id:crypto.randomUUID(),hash,image,action,created:Date.now(),day:day(),classroom:state.classroom,status:'pending'};
    if(save({...state,records:[...state.records,record]})){
      $('photo').value='';$('preview').hidden=true;$('photo-label').hidden=false;
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      notify('인증을 남겼어요! 아래 기록에서 검수를 체험해보세요.');
    }
  }catch{notify('사진을 처리하지 못했어요. 다른 사진으로 다시 시도해주세요.');}
  finally{$('submit').disabled=false;}
});
$('class').addEventListener('change',e=>save({...state,classroom:e.target.value}));
document.querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{
  period=b.dataset.period;document.querySelectorAll('[data-period]').forEach(t=>{t.classList.toggle('active',t===b);t.setAttribute('aria-pressed',String(t===b));});render();
}));
$('class').replaceChildren(...CLASSROOMS.map(name => {
  const option = document.createElement('option'); option.value = name; option.textContent = name; return option;
}));
$('date').textContent=new Date().toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'});
render();
