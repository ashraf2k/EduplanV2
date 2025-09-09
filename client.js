// ====== Adjust this base URL if you deploy server elsewhere ======
// For local dev: http://localhost:3000
const API_BASE = '';

// Small helper for fetch with JSON
async function api(path, opts = {}) {
  const token = localStorage.getItem('eduplan_token');
  const headers = { 'Content-Type': 'application/json', ...(opts.headers||{}) };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(API_BASE + path, { ...opts, headers });
  if (!res.ok) throw new Error((await res.text()) || res.statusText);
  try { return await res.json(); } catch { return {}; }
}

// ===== Parent View =====
const pvLoadBtn = document.getElementById('pv-load');
if (pvLoadBtn) {
  pvLoadBtn.addEventListener('click', async () => {
    const cls = document.getElementById('pv-class').value;
    const week = document.getElementById('pv-week').value;
    const box = document.getElementById('plan-display');
    box.innerHTML = '<p class="muted">Loading…</p>';
    try {
      const data = await api('/api/plan?class=' + encodeURIComponent(cls) + '&week=' + encodeURIComponent(week));
      if (!data || !data.plan) {
        box.innerHTML = '<p class="muted">No plan found for Class ' + cls + ', Week ' + week + '.</p>';
        return;
      }
      box.innerHTML = renderPlanTable(data.plan, data.meta);
    } catch (e) {
      box.innerHTML = '<p class="muted">Failed to load plan. ' + e.message + '</p>';
    }
  });

  document.getElementById('btn-download-pdf')?.addEventListener('click', () => {
    // Use print-css route for PDF export
    window.print();
  });

  document.getElementById('btn-download-img')?.addEventListener('click', () => {
    const node = document.getElementById('plan-display');
    downloadElementAsImage(node, 'WeeklyPlan.png');
  });
}

function renderPlanTable(plan, meta) {
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
  const rows = days.map(d => {
    const key = d.slice(0,3).toLowerCase();
    return `<tr><th>${d}</th><td>${escapeHtml(plan[key]||'')}</td></tr>`;
  }).join('');
  const head = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
    <h3 style="margin:0;">Class ${plan.class}, Week ${plan.week}</h3>
    <small class="muted">Updated: ${new Date(meta.updatedAt).toLocaleString()} by ${meta.teacher}</small>
  </div>`;
  return head + `<table class="plan-table"><tbody>${rows}</tbody></table>`;
}

function escapeHtml(s){return String(s||'').replace(/[&<>"']/g,m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]))}

// SVG foreignObject-based HTML to PNG
async function downloadElementAsImage(el, filename='download.png'){
  const rect = el.getBoundingClientRect();
  const width = Math.ceil(rect.width);
  const height = Math.ceil(rect.height);
  const xml = new XMLSerializer().serializeToString(el.cloneNode(true));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml">${xml}</div>
    </foreignObject>
  </svg>`;
  const blob = new Blob([svg], {type:'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,width,height);
    ctx.drawImage(img, 0, 0);
    canvas.toBlob(b => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
      URL.revokeObjectURL(url);
    });
  };
  img.onerror = () => alert('Image export may be restricted by your browser. Try using PDF export instead.');
  img.src = url;
}

// ===== Teacher Portal =====
const regBtn = document.getElementById('btn-register');
if (regBtn) {
  regBtn.addEventListener('click', async () => {
    const u = document.getElementById('t-reg-username').value.trim();
    const p = document.getElementById('t-reg-password').value;
    try {
      await api('/api/register', { method:'POST', body: JSON.stringify({ username:u, password:p })});
      alert('Account created. You can login now.');
    } catch(e){ alert('Register failed: ' + e.message); }
  });
}

const loginBtn = document.getElementById('btn-login');
if (loginBtn) {
  loginBtn.addEventListener('click', async () => {
    const u = document.getElementById('t-login-username').value.trim();
    const p = document.getElementById('t-login-password').value;
    const status = document.getElementById('t-login-status');
    status.textContent = 'Logging in…';
    try {
      const result = await api('/api/login', { method:'POST', body: JSON.stringify({ username:u, password:p })});
      localStorage.setItem('eduplan_token', result.token);
      status.textContent = 'Logged in as ' + result.user.username + ' (' + result.user.role + ')';
      document.getElementById('t-editor').style.display = 'block';
    } catch(e){
      status.textContent = 'Login failed: ' + e.message;
    }
  });
}

const tLoadBtn = document.getElementById('btn-load-plan');
if (tLoadBtn) {
  tLoadBtn.addEventListener('click', async () => {
    const cls = document.getElementById('t-class').value;
    const week = document.getElementById('t-week').value;
    try {
      const data = await api('/api/plan?class=' + encodeURIComponent(cls) + '&week=' + encodeURIComponent(week));
      if (data && data.plan) fillEditor(data.plan);
      else clearEditor();
    } catch(e){ alert('Load failed: ' + e.message); }
  });
}

const tSaveBtn = document.getElementById('btn-save-plan');
if (tSaveBtn) {
  tSaveBtn.addEventListener('click', async () => {
    const payload = {
      class: document.getElementById('t-class').value,
      week: document.getElementById('t-week').value,
      mon: document.getElementById('mon').value,
      tue: document.getElementById('tue').value,
      wed: document.getElementById('wed').value,
      thu: document.getElementById('thu').value,
      fri: document.getElementById('fri').value,
    };
    const status = document.getElementById('t-save-status');
    status.textContent = 'Saving…';
    try {
      await api('/api/plan', { method:'POST', body: JSON.stringify(payload) });
      status.textContent = 'Saved ✓';
      setTimeout(()=>status.textContent='',2000);
    } catch(e){ status.textContent = 'Save failed: ' + e.message; }
  });
}

function fillEditor(p){
  document.getElementById('mon').value = p.mon||'';
  document.getElementById('tue').value = p.tue||'';
  document.getElementById('wed').value = p.wed||'';
  document.getElementById('thu').value = p.thu||'';
  document.getElementById('fri').value = p.fri||'';
}
function clearEditor(){ fillEditor({}); }

// ===== Admin =====
const aLoginBtn = document.getElementById('btn-admin-login');
if (aLoginBtn) {
  aLoginBtn.addEventListener('click', async () => {
    const u = document.getElementById('a-login-username').value.trim();
    const p = document.getElementById('a-login-password').value;
    const status = document.getElementById('a-login-status');
    status.textContent = 'Logging in…';
    try {
      const result = await api('/api/login', { method:'POST', body: JSON.stringify({ username:u, password:p })});
      if (result.user.role !== 'admin') throw new Error('Not an admin account.');
      localStorage.setItem('eduplan_token', result.token);
      status.textContent = 'Admin logged in';
      document.getElementById('a-panel').style.display = 'block';
      loadUsers(); loadReport();
    } catch(e){ status.textContent = 'Login failed: ' + e.message; }
  });
}

const aLoadBtn = document.getElementById('btn-admin-load-plan');
if (aLoadBtn) {
  aLoadBtn.addEventListener('click', async () => {
    const cls = document.getElementById('a-class').value;
    const week = document.getElementById('a-week').value;
    try {
      const data = await api('/api/plan?class=' + encodeURIComponent(cls) + '&week=' + encodeURIComponent(week));
      const p = data.plan || {};
      document.getElementById('a-mon').value = p.mon||'';
      document.getElementById('a-tue').value = p.tue||'';
      document.getElementById('a-wed').value = p.wed||'';
      document.getElementById('a-thu').value = p.thu||'';
      document.getElementById('a-fri').value = p.fri||'';
    } catch(e){ alert('Load failed: ' + e.message); }
  });
}

const aSaveBtn = document.getElementById('btn-admin-save-plan');
if (aSaveBtn) {
  aSaveBtn.addEventListener('click', async () => {
    const payload = {
      class: document.getElementById('a-class').value,
      week: document.getElementById('a-week').value,
      mon: document.getElementById('a-mon').value,
      tue: document.getElementById('a-tue').value,
      wed: document.getElementById('a-wed').value,
      thu: document.getElementById('a-thu').value,
      fri: document.getElementById('a-fri').value,
      byAdmin: true
    };
    try {
      await api('/api/plan', { method:'POST', body: JSON.stringify(payload) });
      alert('Saved ✓');
      loadReport();
    } catch(e){ alert('Save failed: ' + e.message); }
  });
}

async function loadUsers(){
  try {
    const data = await api('/api/users');
    const tbody = document.querySelector('#a-users tbody');
    tbody.innerHTML = data.users.map(u => `<tr><td>${escapeHtml(u.username)}</td><td>${u.role}</td><td>${new Date(u.createdAt).toLocaleString()}</td></tr>`).join('');
  } catch(e){ console.warn('Users load failed', e); }
}

async function loadReport(){
  try {
    const data = await api('/api/report');
    const tbody = document.querySelector('#a-report tbody');
    tbody.innerHTML = data.logs.map(l => `<tr>
      <td>${new Date(l.timestamp).toLocaleString()}</td>
      <td>${escapeHtml(l.teacher)}</td>
      <td>${l.class}</td>
      <td>${l.week}</td>
      <td>${l.action}</td>
    </tr>`).join('');
  } catch(e){ console.warn('Report load failed', e); }
}
