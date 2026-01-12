// JLF Sessions Recommender — frontend logic (auto-fetch edition)

// STATE
let programme = null;
let sessions = []; // normalized sessions
let datesAvailable = [];
let currentSlide = 1;
const maxSlides = 4;
const majorCategories = [
  { id: 'literature', label: 'Literature', keywords: ['Fiction','Non-Fiction','Literature','Short Story','Debut Novel','Memoir','Autobiography'] },
  { id: 'poetry', label: 'Poetry', keywords: ['Poetry'] },
  { id: 'history', label: 'History', keywords: ['History','Indian History','Ancient India','Historical figures'] },
  { id: 'politics', label: 'Politics & Law', keywords: ['Politics','Current Affairs','Policy','Law','Diplomacy'] },
  { id: 'science', label: 'Science & Technology', keywords: ['Science','Technology','Digital','Internet'] },
  { id: 'business', label: 'Business & Economy', keywords: ['Business','Economy','Entrepreneurship','Investment'] },
  { id: 'environment', label: 'Environment', keywords: ['Environment','Climate','Conservation','Wildlife'] },
  { id: 'culture', label: 'Culture & Arts', keywords: ['Culture','Art','Music','Theatre','Performance'] },
  { id: 'food', label: 'Food & Lifestyle', keywords: ['Food','Food Critique','Food and Memory','Lifestyle'] },
  { id: 'kids', label: 'Young Readers & Education', keywords: ["Children's Literature",'Education','Young Readers'] },
  { id: 'sport', label: 'Sports', keywords: ['Sports'] },
  { id: 'other', label: 'Other', keywords: [] }
];

const ui = {
  fetchApiBtn: document.getElementById('fetchApiBtn'),
  fileInput: document.getElementById('fileInput'),
  jsonTextarea: document.getElementById('jsonTextarea'),
  loadButton: document.getElementById('loadButton'),
  loadSample: document.getElementById('loadSample'),
  loadMsg: document.getElementById('loadMsg'),
  wizard: document.getElementById('wizard'),
  majorTags: document.getElementById('majorTags'),
  subInterestsWrap: document.getElementById('subInterestsWrap'),
  famousToggle: document.getElementById('famousToggle'),
  daysList: document.getElementById('daysList'),
  sessionsSlider: document.getElementById('sessionsSlider'),
  sessionsCount: document.getElementById('sessionsCount'),
  submitBtn: document.getElementById('submitBtn'),
  loader: document.getElementById('loader'),
  results: document.getElementById('results'),
  progressBar: document.getElementById('progressBar'),
  exportJson: document.getElementById('exportJson'),
  downloadIcs: document.getElementById('downloadIcs'),
  restartBtn: document.getElementById('restartBtn')
};

// Helpers
function trimHtml(html){
  if(!html) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}
function parseTimeStrToMinutes(timeStr){
  const m = (timeStr||'').trim().match(/^(\d{1,2}):?(\d{0,2})\s*(AM|PM)$/i);
  if(!m) return null;
  let h = parseInt(m[1],10);
  let mins = m[2] ? parseInt(m[2],10) : 0;
  const ampm = m[3].toUpperCase();
  if(ampm === 'AM' && h === 12) h = 0;
  if(ampm === 'PM' && h !== 12) h += 12;
  return h*60 + mins;
}
function parseTimeSlot(slot){
  if(!slot) return {start:null,end:null};
  const parts = slot.split('-').map(s=>s.trim());
  const start = parseTimeStrToMinutes(parts[0]) || null;
  const end = parts[1] ? parseTimeStrToMinutes(parts[1]) : null;
  return { start, end };
}

// Normalizer
function normalizeProgramme(progJson){
  sessions = [];
  datesAvailable = [];
  if(!progJson || !progJson.programs) return;
  const progs = progJson.programs;
  progs.forEach(p=>{
    const dateIso = p.date ? (new Date(p.date)).toISOString().slice(0,10) : null;
    if(dateIso && !datesAvailable.includes(dateIso)) datesAvailable.push(dateIso);
    const { start, end } = parseTimeSlot(p.time_slot || '');
    const speakers = [];
    if(Array.isArray(p.program_data)){
      p.program_data.forEach(pd=>{
        const nameParts = [];
        if(pd.title) nameParts.push(pd.title);
        if(pd.first_name) nameParts.push(pd.first_name);
        if(pd.last_name) nameParts.push(pd.last_name);
        const name = nameParts.join(' ').trim();
        if(name) speakers.push(name);
      });
    }
    if((!speakers.length) && p.location){
      const m = p.location.match(/in conversation with\s*([^;]+)/i);
      if(m && m[1]) {
        const raw = m[1].replace(/\sand\s/gi,',');
        raw.split(/[;,]/).map(s=>s.trim()).filter(Boolean).forEach(n=>speakers.push(n));
      } else {
        const md = (p.description||'').match(/in conversation with\s*([^<\n]+)/i);
        if(md && md[1]) {
          const raw = md[1].replace(/\sand\s/gi,',');
          raw.split(/[;,]/).map(s=>s.trim()).filter(Boolean).forEach(n=>speakers.push(n));
        }
      }
    }
    const tags = [];
    if(p.theme_name) tags.push(p.theme_name);
    const sess = {
      id: p.id,
      title: p.name || '',
      description: p.description ? trimHtml(p.description) : '',
      rawDescription: p.description || '',
      date: dateIso,
      time_slot: p.time_slot || '',
      start_time_min: start,
      end_time_min: end,
      venue: p.hall_name || p.location || '',
      speakers: speakers,
      tags: tags,
      is_imp: p.is_imp || 0,
      original: p
    };
    sessions.push(sess);
  });
  datesAvailable.sort();
}

// UI renderers
function renderMajorTags(){
  ui.majorTags.innerHTML = '';
  majorCategories.forEach(cat=>{
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = cat.label;
    chip.dataset.id = cat.id;
    chip.onclick = ()=>{
      chip.classList.toggle('active');
      renderSubInterests();
    };
    ui.majorTags.appendChild(chip);
  });
}
function getSelectedMajorCategories(){
  return Array.from(ui.majorTags.querySelectorAll('.chip.active')).map(c=>c.dataset.id);
}
function renderSubInterests(){
  ui.subInterestsWrap.innerHTML = '';
  const selected = getSelectedMajorCategories();
  if(selected.length === 0){
    ui.subInterestsWrap.textContent = 'Choose a major category above to see sub-interests.';
    return;
  }
  const container = document.createElement('div');
  container.className = 'chips';
  selected.forEach(id=>{
    const cat = majorCategories.find(c=>c.id===id);
    if(!cat) return;
    cat.keywords.forEach(k=>{
      const chip = document.createElement('div');
      chip.className = 'chip';
      chip.textContent = k;
      chip.dataset.keyword = k;
      chip.onclick = ()=> chip.classList.toggle('active');
      container.appendChild(chip);
    });
  });
  ui.subInterestsWrap.appendChild(container);
}
function renderDays(){
  ui.daysList.innerHTML = '';
  if(!datesAvailable.length){
    ui.daysList.textContent = 'No dates found in the uploaded/fetched programme.';
    return;
  }
  datesAvailable.forEach(d=>{
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = (new Date(d)).toLocaleDateString();
    chip.dataset.date = d;
    chip.onclick = ()=> chip.classList.toggle('active');
    ui.daysList.appendChild(chip);
  });
}

// slides
function showSlide(n){
  currentSlide = n;
  document.querySelectorAll('.slide').forEach(s=>{
    s.classList.toggle('hidden', parseInt(s.dataset.slide)!==n);
  });
  const pct = Math.round(((n-1)/(maxSlides-1))*100);
  ui.progressBar.style.width = pct + '%';
}
document.getElementById('next1').onclick = ()=> showSlide(2);
document.getElementById('back2').onclick = ()=> showSlide(1);
document.getElementById('next2').onclick = ()=> showSlide(3);
document.getElementById('back3').onclick = ()=> showSlide(2);
document.getElementById('restartBtn').onclick = ()=> location.reload();
ui.sessionsSlider.oninput = ()=> { ui.sessionsCount.textContent = ui.sessionsSlider.value; };
function showLoader(show){
  ui.loader.classList.toggle('hidden', !show);
}

// Scoring
function scoreSession(sess, user){
  let score = 0;
  const lowerTags = (sess.tags || []).map(t=>t.toLowerCase());
  user.subInterests.forEach(si=>{
    const sLow = si.toLowerCase();
    if(lowerTags.some(t=>t.includes(sLow))) score += 3;
    if(sess.title.toLowerCase().includes(sLow)) score += 2;
    if(sess.description.toLowerCase().includes(sLow)) score += 1;
  });
  user.majors.forEach(mid=>{
    const cat = majorCategories.find(c=>c.id===mid);
    if(!cat) return;
    cat.keywords.forEach(k=>{
      const kl = k.toLowerCase();
      if(sess.title.toLowerCase().includes(kl) || sess.description.toLowerCase().includes(kl) || (sess.tags||[]).some(t=>t.toLowerCase().includes(kl))){
        score += 1;
      }
    });
  });
  if(sess.speakers && sess.speakers.length > 0){
    score += Math.min(2, sess.speakers.length);
    if(user.famous){
      if(sess.speakers.length >= 2) score += 2;
      if(/keynote|address|award|inaugural/i.test(sess.title + ' ' + sess.description)) score += 2;
    }
  }
  if(sess.original && sess.original.is_imp) score += 3;
  if(!sess.title) score -= 2;
  return score;
}
function pickNonOverlapping(sortedSessions, limit){
  const picked = [];
  sortedSessions.forEach(s=>{
    if(picked.length >= limit) return;
    if(s.start_time_min == null || s.end_time_min == null){
      picked.push(s);
      return;
    }
    const overlaps = picked.some(p=>{
      if(p.start_time_min == null || p.end_time_min == null) return false;
      return (s.start_time_min < p.end_time_min) && (s.end_time_min > p.start_time_min);
    });
    if(!overlaps) picked.push(s);
  });
  return picked;
}

// run recommendation
function runRecommendation(){
  const majors = getSelectedMajorCategories();
  const subInterests = Array.from(document.querySelectorAll('#subInterestsWrap .chip.active')).map(c=>c.dataset.keyword);
  const days = Array.from(ui.daysList.querySelectorAll('.chip.active')).map(c=>c.dataset.date);
  const sessionsPerDay = parseInt(ui.sessionsSlider.value,10);
  const famous = ui.famousToggle.checked;
  const user = { majors, subInterests, days, sessionsPerDay, famous };
  const resultsByDay = {};
  days.forEach(day=>{
    const forDay = sessions.filter(s=>s.date === day);
    const scored = forDay.map(s=>{
      return { session: s, score: scoreSession(s,user) };
    });
    scored.sort((a,b)=> (b.score - a.score) || (b.session.is_imp - a.session.is_imp) || ((a.session.start_time_min||0) - (b.session.start_time_min||0)) );
    const sortedSessions = scored.map(s=>({...s.session, _score: s.score}));
    const picked = pickNonOverlapping(sortedSessions, sessionsPerDay);
    resultsByDay[day] = picked;
  });
  return { user, resultsByDay };
}

// render results
function renderResults(packageRes){
  ui.results.innerHTML = '';
  const { user, resultsByDay } = packageRes;
  if(user.days.length === 0){
    ui.results.innerHTML = '<div class="muted">No days selected.</div>';
    return;
  }
  user.days.forEach(day=>{
    const dayDiv = document.createElement('div');
    dayDiv.className = 'result-card';
    const h = document.createElement('div');
    h.className = 'session-title';
    h.textContent = (new Date(day)).toLocaleDateString();
    dayDiv.appendChild(h);
    const list = resultsByDay[day] || [];
    if(list.length === 0){
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'No matching sessions found for this day with selected filters.';
      dayDiv.appendChild(empty);
    } else {
      list.forEach(s=>{
        const item = document.createElement('div');
        item.style.marginTop = '8px';
        item.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div class="session-title">${s.title || '(untitled session)'}</div>
            <div class="muted">${s.time_slot}</div>
          </div>
          <div class="meta">${s.venue} • ${s.speakers.join(', ')}</div>
          <div style="margin-top:8px">${s.description ? (s.description.length>280 ? s.description.slice(0,280)+'…' : s.description) : ''}</div>
          <div style="margin-top:8px">
            ${ (s.speakers||[]).map(sp=>`<span class="speaker">${sp}</span>`).join('') }
          </div>
          <div class="muted" style="margin-top:8px">Match score: ${s._score || 0}</div>
        `;
        dayDiv.appendChild(item);
      });
    }
    ui.results.appendChild(dayDiv);
  });

  ui.exportJson.onclick = ()=>{
    const exportArr = [];
    Object.entries(resultsByDay).forEach(([day, arr])=>{
      arr.forEach(s=>{
        exportArr.push({
          id: s.id,
          title: s.title,
          description: s.rawDescription || s.description,
          start_time: s.time_slot ? s.time_slot.split('-')[0].trim() : '',
          end_time: s.time_slot ? (s.time_slot.split('-')[1] ? s.time_slot.split('-')[1].trim() : '') : '',
          venue: s.venue,
          speakers: s.speakers,
          tags: s.tags
        });
      });
    });
    const blob = new Blob([JSON.stringify(exportArr, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'jlf_recommendations.json'; a.click();
    URL.revokeObjectURL(url);
  };

  ui.downloadIcs.onclick = ()=>{
    alert('ICS export not implemented in this demo. Ask me if you want ICS per session added.');
  };
}

// load programme from file or textarea
document.getElementById('loadButton').onclick = ()=>{
  const file = ui.fileInput.files[0];
  if(file){
    const reader = new FileReader();
    reader.onload = (e)=>{
      try{
        const parsed = JSON.parse(e.target.result);
        programme = parsed;
        normalizeProgramme(programme);
        onProgrammeLoaded();
      }catch(err){
        ui.loadMsg.textContent = 'Invalid JSON file: ' + err.message;
      }
    };
    reader.readAsText(file, 'utf-8');
    return;
  }
  const txt = ui.jsonTextarea.value.trim();
  if(!txt){
    ui.loadMsg.textContent = 'Please upload a JSON file or paste JSON in the box.';
    return;
  }
  try{
    const parsed = JSON.parse(txt);
    programme = parsed;
    normalizeProgramme(programme);
    onProgrammeLoaded();
  }catch(err){
    ui.loadMsg.textContent = 'Invalid JSON: ' + err.message;
  }
};

// load sample
ui.loadSample.onclick = async ()=>{
  try{
    const resp = await fetch('sample_programme.json');
    const parsed = await resp.json();
    ui.jsonTextarea.value = JSON.stringify(parsed, null, 2);
    programme = parsed;
    normalizeProgramme(programme);
    onProgrammeLoaded();
  }catch(err){
    ui.loadMsg.textContent = 'Failed to load sample: ' + err.message;
  }
};

// --------- NEW: fetch from API (merges 5 days) ----------
ui.fetchApiBtn.onclick = async ()=>{
  // Dates to fetch
  const dates = ['2026-01-15','2026-01-16','2026-01-17','2026-01-18','2026-01-19'];
  // Base API (as you provided)
  const base = 'https://api.jaipurliteraturefestival.org/api/programmePage?lang=en&search=&date={DATE}&theme_id=&hall_id=&year=2026';
  ui.fetchApiBtn.disabled = true;
  ui.loadMsg.textContent = 'Fetching programme from API for 5 days...';
  try{
    // fetch in parallel
    const fetches = dates.map(d=>{
      const url = base.replace('{DATE}', encodeURIComponent(d));
      return fetch(url).then(r=>{
        if(!r.ok) throw new Error(`HTTP ${r.status} ${r.statusText} for ${d}`);
        return r.json().then(json => ({date:d, ok:true, json}));
      }).catch(err=>{
        return {date:d, ok:false, error: err.message || String(err)};
      });
    });
    const results = await Promise.all(fetches);
    // examine results
    const errors = results.filter(r=>!r.ok);
    if(errors.length){
      ui.loadMsg.innerHTML = 'Some requests failed: <br/>' + errors.map(e=>`${e.date}: ${e.error}`).join('<br/>') + '<br/>If you see CORS errors, the API blocks browser requests; paste JSON instead.';
      // still proceed with successful ones if any
    }
    const oks = results.filter(r=>r.ok).map(r=>r.json);
    if(oks.length === 0){
      ui.fetchApiBtn.disabled = false;
      return;
    }
    // Merge programs/halls/themes/dates
    const merged = { programs: [], halls: [], themes: [], dates: [], metadata: { title: 'Merged JLF Programme' } };
    const progMap = new Map();
    const hallMap = new Map();
    const themeMap = new Map();
    oks.forEach(obj=>{
      if(!obj) return;
      (obj.programs || []).forEach(p=>{
        if(!progMap.has(p.id)){
          progMap.set(p.id, p);
        } else {
          // keep existing (duplicates across day fetches unlikely)
        }
      });
      (obj.halls || []).forEach(h=>{
        if(!hallMap.has(h.id)) hallMap.set(h.id, h);
      });
      (obj.themes || []).forEach(t=>{
        if(!themeMap.has(t.id)) themeMap.set(t.id, t);
      });
      (obj.dates || []).forEach(d=>{
        const dstr = d.date || d;
        if(dstr && !merged.dates.find(x=>x.date===dstr)) merged.dates.push({date:dstr});
      });
    });
    merged.programs = Array.from(progMap.values());
    merged.halls = Array.from(hallMap.values());
    merged.themes = Array.from(themeMap.values());
    // set programme and normalize
    programme = merged;
    normalizeProgramme(programme);
    onProgrammeLoaded();
    ui.loadMsg.textContent = `Fetched and merged ${merged.programs.length} programs across ${merged.dates.length || dates.length} dates.`;
  }catch(err){
    ui.loadMsg.textContent = 'Failed to fetch programme: ' + (err.message || String(err));
  } finally {
    ui.fetchApiBtn.disabled = false;
  }
};

// on load success
function onProgrammeLoaded(){
  ui.loadMsg.textContent = 'Programme loaded: ' + sessions.length + ' sessions, ' + datesAvailable.length + ' dates.';
  ui.wizard.classList.remove('hidden');
  renderMajorTags();
  renderSubInterests();
  renderDays();
  showSlide(1);
  document.querySelector('#uploader').scrollIntoView({behavior:'smooth'});
}

// submit & recommend
ui.submitBtn.onclick = async ()=>{
  showLoader(true);
  ui.submitBtn.disabled = true;
  await new Promise(r=>setTimeout(r, 600));
  const res = runRecommendation();
  showLoader(false);
  ui.submitBtn.disabled = false;
  showSlide(4);
  renderResults(res);
};

// initialize UI
renderMajorTags();
renderSubInterests();
renderDays();
showSlide(1);