// ===== API Helper =====
const api = {
  async req(method, path, body, isForm) {
    const opts = { method, credentials: 'include' };
    if (body && !isForm) { opts.headers = {'Content-Type':'application/json'}; opts.body = JSON.stringify(body); }
    if (isForm) opts.body = body;
    const r = await fetch('/api' + path, opts);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Erro ' + r.status);
    return data;
  },
  get: (p) => api.req('GET', p),
  post: (p, b) => api.req('POST', p, b),
  put: (p, b) => api.req('PUT', p, b),
  del: (p) => api.req('DELETE', p),
  upload: (p, f) => api.req('POST', p, f, true),
};

// ===== State =====
let currentUser = null;
let currentPage = 'dashboard';

// ===== Toast =====
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ===== Modal =====
const Modal = {
  open(title, bodyHtml, footerHtml, size = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    const m = document.getElementById('modal');
    m.className = 'modal' + (size ? ' ' + size : '');
    document.getElementById('modal-overlay').classList.remove('hidden');
  },
  close() { document.getElementById('modal-overlay').classList.add('hidden'); },
};
document.getElementById('modal-close').onclick = Modal.close;
document.getElementById('modal-overlay').onclick = (e) => { if (e.target.id === 'modal-overlay') Modal.close(); };

// ===== Utils =====
function fmt(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B','KB','MB','GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return (bytes / Math.pow(k,i)).toFixed(1) + ' ' + sizes[i];
}
function timeAgo(dt) {
  if (!dt) return 'nunca';
  const diff = (Date.now() - new Date(dt + 'Z').getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return Math.floor(diff/60) + 'm atrás';
  if (diff < 86400) return Math.floor(diff/3600) + 'h atrás';
  return Math.floor(diff/86400) + 'd atrás';
}
function mediaIcon(type) {
  const icons = { image:'🖼️', video:'🎬', webpage:'🌐', html:'📄', document:'📑' };
  return icons[type] || '📁';
}
function statusBadge(status) {
  const cls = status === 'online' ? 'badge-online' : 'badge-offline';
  return `<span class="badge ${cls}">${status === 'online' ? 'Online' : 'Offline'}</span>`;
}
function emptyState(icon, title, desc) {
  return `<div class="empty-state"><div style="font-size:3rem">${icon}</div><h3>${title}</h3><p>${desc}</p></div>`;
}

// ===== Auth =====
async function checkAuth() {
  try {
    currentUser = await api.get('/auth/me');
    showApp();
  } catch { showLogin(); }
}

function showLogin() {
  document.getElementById('login-page').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

function showApp() {
  document.getElementById('login-page').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('user-name').textContent = currentUser.name;
  document.getElementById('user-avatar').textContent = currentUser.name[0].toUpperCase();
  document.getElementById('user-role').textContent = currentUser.role === 'admin' ? 'Administrador' : 'Editor';
  if (currentUser.role !== 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
  }
  navigate(location.hash.replace('#','') || 'dashboard');
}

document.getElementById('login-form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  const err = document.getElementById('login-error');
  err.classList.add('hidden');
  btn.disabled = true; btn.textContent = 'Entrando...';
  try {
    const data = await api.post('/auth/login', {
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value,
    });
    currentUser = data.user;
    showApp();
  } catch(ex) {
    err.textContent = ex.message; err.classList.remove('hidden');
  } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
};

document.getElementById('logout-btn').onclick = async () => {
  await api.post('/auth/logout');
  currentUser = null;
  showLogin();
};

// ===== Router =====
const pageActions = {
  dashboard: { title: 'Dashboard', btn: null },
  screens: { title: 'Telas', btn: '+ Nova Tela' },
  playlists: { title: 'Playlists', btn: '+ Nova Playlist' },
  media: { title: 'Conteúdo', btn: '+ Adicionar Conteúdo' },
  schedules: { title: 'Agendamentos', btn: '+ Novo Agendamento' },
  users: { title: 'Usuários', btn: '+ Novo Usuário' },
};

function navigate(page) {
  if (!pageActions[page]) page = 'dashboard';
  currentPage = page;
  location.hash = page;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  const pa = pageActions[page];
  document.getElementById('page-title').textContent = pa.title;
  const btn = document.getElementById('topbar-action-btn');
  if (pa.btn) { btn.textContent = pa.btn; btn.classList.remove('hidden'); btn.onclick = () => openCreateModal(page); }
  else btn.classList.add('hidden');
  document.getElementById('sidebar').classList.remove('open');
  renderPage(page);
}

document.querySelectorAll('.nav-item').forEach(el => {
  el.onclick = (e) => { e.preventDefault(); navigate(el.dataset.page); };
});
document.getElementById('sidebar-open').onclick = () => document.getElementById('sidebar').classList.add('open');
document.getElementById('sidebar-close').onclick = () => document.getElementById('sidebar').classList.remove('open');
window.onhashchange = () => navigate(location.hash.replace('#',''));

// ===== Page Renderer =====
async function renderPage(page) {
  const content = document.getElementById('content');
  content.innerHTML = '<div style="text-align:center;padding:3rem;color:var(--text-muted)">Carregando...</div>';
  try {
    switch(page) {
      case 'dashboard': await renderDashboard(); break;
      case 'screens': await renderScreens(); break;
      case 'playlists': await renderPlaylists(); break;
      case 'media': await renderMedia(); break;
      case 'schedules': await renderSchedules(); break;
      case 'users': await renderUsers(); break;
    }
  } catch(ex) {
    content.innerHTML = `<div class="alert alert-error">Erro ao carregar: ${ex.message}</div>`;
  }
}

// ===== DASHBOARD =====
async function renderDashboard() {
  const s = await api.get('/dashboard/stats');
  document.getElementById('content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card" style="--accent-color:#4f46e5">
        <div class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>
        <div class="stat-value">${s.screens}</div>
        <div class="stat-label">Telas cadastradas</div>
        <div class="stat-sub">${s.online} online agora</div>
      </div>
      <div class="stat-card" style="--accent-color:#10b981">
        <div class="stat-icon" style="background:rgba(16,185,129,.15)"><svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg></div>
        <div class="stat-value">${s.schedules}</div>
        <div class="stat-label">Agendamentos ativos</div>
      </div>
      <div class="stat-card" style="--accent-color:#f59e0b">
        <div class="stat-icon" style="background:rgba(245,158,11,.15)"><svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div>
        <div class="stat-value">${s.playlists}</div>
        <div class="stat-label">Playlists criadas</div>
      </div>
      <div class="stat-card" style="--accent-color:#06b6d4">
        <div class="stat-icon" style="background:rgba(6,182,212,.15)"><svg viewBox="0 0 24 24" fill="none" stroke="#06b6d4" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>
        <div class="stat-value">${s.media}</div>
        <div class="stat-label">Arquivos de mídia</div>
        <div class="stat-sub">${fmt(s.storage)} usados</div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h3 class="card-title">Telas recentes</h3></div>
      ${s.recentScreens.length === 0 ? emptyState('🖥️','Nenhuma tela','Cadastre uma tela para começar') : `
      <div class="table-wrapper"><table>
        <thead><tr><th>Nome</th><th>Status</th><th>Playlist</th><th>Localização</th><th>Última atividade</th></tr></thead>
        <tbody>${s.recentScreens.map(sc => `
          <tr>
            <td><strong>${sc.name}</strong></td>
            <td>${statusBadge(sc.status)}</td>
            <td>${sc.playlist_name || '<span class="text-muted">—</span>'}</td>
            <td>${sc.location || '—'}</td>
            <td class="text-muted text-sm">${timeAgo(sc.last_seen)}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>`}
    </div>`;
}

// ===== SCREENS =====
async function renderScreens() {
  const screens = await api.get('/screens');
  const c = document.getElementById('content');
  if (screens.length === 0) {
    c.innerHTML = `<div class="card">${emptyState('🖥️','Nenhuma tela cadastrada','Clique em "+ Nova Tela" para começar')}</div>`;
    return;
  }
  c.innerHTML = `<div class="screens-grid" id="screens-grid"></div>`;
  const grid = document.getElementById('screens-grid');
  screens.forEach(sc => {
    const card = document.createElement('div');
    card.className = 'screen-card';
    card.innerHTML = `
      <div class="screen-card-header">
        <div class="screen-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>
        <div class="screen-actions">
          <button class="btn-icon" title="Editar" onclick="editScreen(${sc.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
          <button class="btn-icon" title="Excluir" onclick="deleteScreen(${sc.id},'${sc.name.replace(/'/g,"\\'")}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></button>
        </div>
      </div>
      <div class="screen-name">${sc.name}</div>
      ${sc.location ? `<div class="screen-location">📍 ${sc.location}</div>` : ''}
      ${statusBadge(sc.status)}
      <div class="screen-token-box">
        <span class="token-val">${sc.token}</span>
        <button class="btn-icon" style="width:24px;height:24px" title="Copiar token" onclick="copyToken('${sc.token}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
        </button>
      </div>
      ${sc.playlist_name ? `<div class="screen-playlist">▶ ${sc.playlist_name}</div>` : '<div class="screen-playlist text-muted">Sem playlist</div>'}
      <a href="/player.html#${sc.token}" target="_blank" class="btn btn-secondary btn-sm" style="justify-content:center">Abrir Player</a>`;
    grid.appendChild(card);
  });
}

window.copyToken = (t) => { navigator.clipboard.writeText(t); toast('Token copiado!'); };
window.deleteScreen = async (id, name) => {
  if (!confirm(`Excluir a tela "${name}"?`)) return;
  await api.del('/screens/' + id); toast('Tela excluída'); renderPage('screens');
};
window.editScreen = async (id) => {
  const [sc, pls] = await Promise.all([api.get('/screens/' + id), api.get('/playlists')]);
  const plOpts = pls.map(p => `<option value="${p.id}" ${sc.playlist_id == p.id ? 'selected' : ''}>${p.name}</option>`).join('');
  Modal.open('Editar Tela', `
    <div class="form-group"><label>Nome</label><input id="e-name" value="${sc.name}"></div>
    <div class="form-group"><label>Localização</label><input id="e-loc" value="${sc.location||''}"></div>
    <div class="form-group"><label>Playlist padrão</label>
      <select id="e-pl"><option value="">Sem playlist</option>${plOpts}</select></div>
    <div class="form-row">
      <div class="form-group"><label>Orientação</label>
        <select id="e-ori"><option value="landscape" ${sc.orientation==='landscape'?'selected':''}>Paisagem</option>
        <option value="portrait" ${sc.orientation==='portrait'?'selected':''}>Retrato</option></select></div>
      <div class="form-group"><label>Resolução</label><input id="e-res" value="${sc.resolution||'1920x1080'}"></div>
    </div>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-primary" onclick="saveScreen(${id})">Salvar</button>`);
};
window.saveScreen = async (id) => {
  await api.put('/screens/' + id, {
    name: document.getElementById('e-name').value,
    location: document.getElementById('e-loc').value,
    playlist_id: document.getElementById('e-pl').value || null,
    orientation: document.getElementById('e-ori').value,
    resolution: document.getElementById('e-res').value,
  });
  Modal.close(); toast('Tela atualizada'); renderPage('screens');
};

// ===== MEDIA =====
async function renderMedia() {
  const search = document.querySelector('#media-search')?.value || '';
  const typeFilter = document.querySelector('#media-type-filter')?.value || 'all';
  const items = await api.get(`/media?search=${encodeURIComponent(search)}&type=${typeFilter}`);
  const c = document.getElementById('content');
  c.innerHTML = `
    <div class="filter-bar">
      <input id="media-search" placeholder="Buscar conteúdo..." value="${search}" oninput="debounceMedia()">
      <select id="media-type-filter" onchange="renderPage('media')">
        <option value="all">Todos os tipos</option>
        <option value="image">Imagens</option>
        <option value="video">Vídeos</option>
        <option value="webpage">Páginas Web</option>
        <option value="html">HTML</option>
      </select>
      <div class="spacer"></div>
    </div>
    ${items.length === 0 ? `<div class="card">${emptyState('🖼️','Nenhum conteúdo','Clique em "+ Adicionar Conteúdo" para começar')}</div>` : `
    <div class="media-grid" id="media-grid">
      ${items.map(m => `
        <div class="media-card">
          <div class="media-thumb">${thumbHtml(m)}</div>
          <div class="media-info">
            <div class="media-name" title="${m.name}">${m.name}</div>
            <div class="media-meta">${mediaIcon(m.type)} ${m.type} • ${m.duration}s</div>
            <div style="display:flex;gap:.4rem;margin-top:.4rem">
              <button class="btn btn-secondary btn-sm" onclick="editMedia(${m.id})">Editar</button>
              <button class="btn btn-danger btn-sm" onclick="deleteMedia(${m.id},'${m.name.replace(/'/g,"\\'")}')">🗑</button>
            </div>
          </div>
        </div>`).join('')}
    </div>`}`;
  if (typeFilter !== 'all') document.querySelector('#media-type-filter').value = typeFilter;
}

function thumbHtml(m) {
  if (m.type === 'image' && m.url) return `<img src="${m.url}" alt="${m.name}" loading="lazy" style="width:100%;height:120px;object-fit:cover">`;
  if (m.type === 'video' && m.url) return `<video src="${m.url}" style="width:100%;height:120px;object-fit:cover" muted></video>`;
  return `<div style="width:100%;height:120px;display:flex;align-items:center;justify-content:center;font-size:2.5rem">${mediaIcon(m.type)}</div>`;
}

let mediaDebounce;
window.debounceMedia = () => { clearTimeout(mediaDebounce); mediaDebounce = setTimeout(() => renderPage('media'), 400); };

window.deleteMedia = async (id, name) => {
  if (!confirm(`Excluir "${name}"?`)) return;
  await api.del('/media/' + id); toast('Conteúdo excluído'); renderPage('media');
};
window.editMedia = async (id) => {
  const m = await api.get('/media/' + id);
  Modal.open('Editar Conteúdo', `
    <div class="form-group"><label>Nome</label><input id="em-name" value="${m.name}"></div>
    <div class="form-group"><label>Duração (segundos)</label><input id="em-dur" type="number" value="${m.duration}" min="1" max="3600"></div>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-primary" onclick="saveMedia(${id})">Salvar</button>`);
};
window.saveMedia = async (id) => {
  await api.put('/media/' + id, { name: document.getElementById('em-name').value, duration: document.getElementById('em-dur').value });
  Modal.close(); toast('Conteúdo atualizado'); renderPage('media');
};

// ===== PLAYLISTS =====
async function renderPlaylists() {
  const pls = await api.get('/playlists');
  const c = document.getElementById('content');
  if (pls.length === 0) {
    c.innerHTML = `<div class="card">${emptyState('🎵','Nenhuma playlist','Clique em "+ Nova Playlist" para criar')}</div>`; return;
  }
  c.innerHTML = `<div class="card"><div class="table-wrapper"><table>
    <thead><tr><th>Nome</th><th>Itens</th><th>Criada por</th><th>Loop</th><th>Ações</th></tr></thead>
    <tbody>${pls.map(p => `<tr>
      <td><strong>${p.name}</strong>${p.description ? `<br><small class="text-muted">${p.description}</small>` : ''}</td>
      <td>${p.item_count || 0} itens</td>
      <td class="text-muted">${p.creator || '—'}</td>
      <td>${p.loop_mode ? '🔁 Sim' : '—'}</td>
      <td style="display:flex;gap:.4rem">
        <button class="btn btn-primary btn-sm" onclick="editPlaylist(${p.id})">✏️ Editar</button>
        <button class="btn btn-danger btn-sm" onclick="deletePlaylist(${p.id},'${p.name.replace(/'/g,"\\'")}')">🗑</button>
      </td>
    </tr>`).join('')}
    </tbody></table></div></div>`;
}

window.deletePlaylist = async (id, name) => {
  if (!confirm(`Excluir playlist "${name}"?`)) return;
  await api.del('/playlists/' + id); toast('Playlist excluída'); renderPage('playlists');
};

window.editPlaylist = async (id) => {
  const [pl, allMedia] = await Promise.all([api.get('/playlists/' + id), api.get('/media')]);
  let items = pl.items || [];

  const renderItems = () => items.map((it, i) => `
    <div class="drag-item" data-idx="${i}">
      <span class="drag-handle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="18" x2="16" y2="18"/></svg></span>
      <span style="flex:1">${mediaIcon(it.media_type || it.type)} ${it.media_name || it.content || 'Item'}</span>
      <input type="number" value="${it.duration}" min="1" max="3600" style="width:60px;padding:.2rem .4rem"
        onchange="items[${i}].duration=parseInt(this.value)">
      <span class="text-muted text-xs">s</span>
      <button class="btn-icon" style="width:24px;height:24px" onclick="removeItem(${i})">✕</button>
    </div>`).join('') || '<p class="text-muted text-sm" style="padding:.5rem">Nenhum item. Clique no conteúdo ao lado →</p>';

  const pickerHtml = allMedia.map(m => `
    <div class="picker-item" onclick="addItem(${m.id},'${m.name.replace(/'/g,"\\'")}','${m.type}',${m.duration})">
      <span class="picker-icon">${mediaIcon(m.type)}</span>
      <div><div style="font-weight:600;font-size:.8rem">${m.name}</div>
      <div class="text-xs text-muted">${m.type} • ${m.duration}s</div></div>
    </div>`).join('') || '<p class="text-muted text-sm" style="padding:.5rem">Nenhum conteúdo cadastrado</p>';

  Modal.open(`Editar: ${pl.name}`, `
    <div class="playlist-editor">
      <div>
        <p class="text-sm text-muted" style="margin-bottom:.5rem">Ordem da playlist (arraste para reorganizar)</p>
        <div class="playlist-items-list" id="pl-items">${renderItems()}</div>
      </div>
      <div>
        <p class="text-sm text-muted" style="margin-bottom:.5rem">Biblioteca de conteúdo</p>
        <div class="playlist-media-picker">${pickerHtml}</div>
      </div>
    </div>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-primary" onclick="savePlaylistItems(${id})">💾 Salvar playlist</button>`, 'modal-xl');

  window.removeItem = (i) => { items.splice(i,1); document.getElementById('pl-items').innerHTML = renderItems(); };
  window.addItem = (mid, name, type, dur) => {
    items.push({ media_id: mid, media_name: name, media_type: type, type:'media', duration: dur });
    document.getElementById('pl-items').innerHTML = renderItems();
  };
};

window.savePlaylistItems = async (id) => {
  const itemEls = document.querySelectorAll('.drag-item');
  const saved = Array.from(itemEls).map((el, i) => {
    const idx = parseInt(el.dataset.idx);
    // get updated duration from input
    const dur = parseInt(el.querySelector('input[type=number]')?.value) || 10;
    return { ...window._plItems?.[idx], duration: dur, position: i };
  });
  await api.put('/playlists/' + id + '/items', { items: saved });
  Modal.close(); toast('Playlist salva!'); renderPage('playlists');
};

// ===== SCHEDULES =====
async function renderSchedules() {
  const scheds = await api.get('/schedules');
  const c = document.getElementById('content');
  if (scheds.length === 0) {
    c.innerHTML = `<div class="card">${emptyState('📅','Nenhum agendamento','Crie agendamentos para exibir playlists em horários específicos')}</div>`; return;
  }
  const dayLabels = { mon:'Seg', tue:'Ter', wed:'Qua', thu:'Qui', fri:'Sex', sat:'Sáb', sun:'Dom' };
  c.innerHTML = `<div class="card"><div class="table-wrapper"><table>
    <thead><tr><th>Nome</th><th>Tela</th><th>Playlist</th><th>Horário</th><th>Dias</th><th>Prioridade</th><th>Status</th><th>Ações</th></tr></thead>
    <tbody>${scheds.map(s => {
      const days = JSON.parse(s.days||'[]').map(d => dayLabels[d]||d).join(', ');
      return `<tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.screen_name||'—'}</td>
        <td>${s.playlist_name||'—'}</td>
        <td>${s.start_time} — ${s.end_time}</td>
        <td class="text-sm">${days}</td>
        <td>${s.priority}</td>
        <td>${s.active ? '<span class="badge badge-online">Ativo</span>' : '<span class="badge badge-offline">Inativo</span>'}</td>
        <td style="display:flex;gap:.4rem">
          <button class="btn btn-secondary btn-sm" onclick="editSchedule(${s.id})">✏️</button>
          <button class="btn btn-danger btn-sm" onclick="deleteSchedule(${s.id},'${s.name.replace(/'/g,"\\'")}')">🗑</button>
        </td>
      </tr>`;
    }).join('')}</tbody></table></div></div>`;
}
window.deleteSchedule = async (id, name) => {
  if (!confirm(`Excluir agendamento "${name}"?`)) return;
  await api.del('/schedules/' + id); toast('Agendamento excluído'); renderPage('schedules');
};
window.editSchedule = async (id) => {
  const [s, screens, pls] = await Promise.all([api.get('/schedules/' + id), api.get('/screens'), api.get('/playlists')]);
  showScheduleModal(s, screens, pls);
};

function showScheduleModal(s, screens, pls) {
  const isNew = !s.id;
  const days = ['mon','tue','wed','thu','fri','sat','sun'];
  const dayLabels = { mon:'Seg', tue:'Ter', wed:'Qua', thu:'Qui', fri:'Sex', sat:'Sáb', sun:'Dom' };
  const activeDays = JSON.parse(s.days || '["mon","tue","wed","thu","fri"]');
  Modal.open(isNew ? 'Novo Agendamento' : 'Editar Agendamento', `
    <div class="form-group"><label>Nome</label><input id="sc-name" value="${s.name||''}"></div>
    <div class="form-row">
      <div class="form-group"><label>Tela</label>
        <select id="sc-screen">${screens.map(sc => `<option value="${sc.id}" ${s.screen_id==sc.id?'selected':''}>${sc.name}</option>`).join('')}</select></div>
      <div class="form-group"><label>Playlist</label>
        <select id="sc-pl">${pls.map(p => `<option value="${p.id}" ${s.playlist_id==p.id?'selected':''}>${p.name}</option>`).join('')}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Início</label><input id="sc-start" type="time" value="${s.start_time||'08:00'}"></div>
      <div class="form-group"><label>Fim</label><input id="sc-end" type="time" value="${s.end_time||'18:00'}"></div>
      <div class="form-group"><label>Prioridade</label><input id="sc-pri" type="number" value="${s.priority||0}" min="0" max="99"></div>
    </div>
    <div class="form-group"><label>Dias da semana</label>
      <div class="checkbox-group">${days.map(d => `
        <label class="checkbox-label">
          <input type="checkbox" value="${d}" ${activeDays.includes(d)?'checked':''}> ${dayLabels[d]}
        </label>`).join('')}</div>
    </div>
    <div class="form-group"><label class="checkbox-label"><input type="checkbox" id="sc-active" ${s.active!==0?'checked':''}> Agendamento ativo</label></div>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-primary" onclick="saveSchedule(${s.id||''})">Salvar</button>`);
}

window.saveSchedule = async (id) => {
  const days = Array.from(document.querySelectorAll('input[type=checkbox][value]')).filter(c => c.checked && c.value.length === 3).map(c => c.value);
  const body = {
    name: document.getElementById('sc-name').value,
    screen_id: document.getElementById('sc-screen').value,
    playlist_id: document.getElementById('sc-pl').value,
    start_time: document.getElementById('sc-start').value,
    end_time: document.getElementById('sc-end').value,
    priority: document.getElementById('sc-pri').value,
    days, active: document.getElementById('sc-active').checked,
  };
  if (id) await api.put('/schedules/' + id, body);
  else await api.post('/schedules', body);
  Modal.close(); toast(id ? 'Agendamento atualizado' : 'Agendamento criado'); renderPage('schedules');
};

// ===== USERS =====
async function renderUsers() {
  const users = await api.get('/users');
  document.getElementById('content').innerHTML = `<div class="card"><div class="table-wrapper"><table>
    <thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>Cadastro</th><th>Ações</th></tr></thead>
    <tbody>${users.map(u => `<tr>
      <td><strong>${u.name}</strong></td><td>${u.email}</td>
      <td><span class="badge badge-primary">${u.role}</span></td>
      <td class="text-muted text-sm">${new Date(u.created_at).toLocaleDateString('pt-BR')}</td>
      <td style="display:flex;gap:.4rem">
        <button class="btn btn-secondary btn-sm" onclick="editUser(${u.id})">✏️</button>
        ${u.id !== currentUser.id ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id},'${u.name.replace(/'/g,"\\'")}')">🗑</button>` : ''}
      </td>
    </tr>`).join('')}</tbody></table></div></div>`;
}
window.deleteUser = async (id, name) => {
  if (!confirm(`Excluir usuário "${name}"?`)) return;
  await api.del('/users/' + id); toast('Usuário excluído'); renderPage('users');
};
window.editUser = async (id) => {
  const u = (await api.get('/users')).find(x => x.id === id);
  Modal.open('Editar Usuário', `
    <div class="form-group"><label>Nome</label><input id="eu-name" value="${u.name}"></div>
    <div class="form-group"><label>Email</label><input id="eu-email" type="email" value="${u.email}"></div>
    <div class="form-group"><label>Nova senha (deixe em branco para manter)</label><input id="eu-pass" type="password" placeholder="••••••••"></div>
    <div class="form-group"><label>Perfil</label>
      <select id="eu-role"><option value="editor" ${u.role==='editor'?'selected':''}>Editor</option>
      <option value="admin" ${u.role==='admin'?'selected':''}>Administrador</option></select></div>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-primary" onclick="saveUser(${id})">Salvar</button>`);
};
window.saveUser = async (id) => {
  const pass = document.getElementById('eu-pass').value;
  const body = { name: document.getElementById('eu-name').value, email: document.getElementById('eu-email').value, role: document.getElementById('eu-role').value };
  if (pass) body.password = pass;
  await api.put('/users/' + id, body);
  Modal.close(); toast('Usuário atualizado'); renderPage('users');
};

// ===== CREATE MODALS =====
async function openCreateModal(page) {
  if (page === 'screens') {
    const pls = await api.get('/playlists');
    Modal.open('Nova Tela', `
      <div class="form-group"><label>Nome</label><input id="ns-name" placeholder="Ex: TV Recepção"></div>
      <div class="form-group"><label>Localização</label><input id="ns-loc" placeholder="Ex: Andar Térreo"></div>
      <div class="form-group"><label>Playlist padrão</label>
        <select id="ns-pl"><option value="">Sem playlist</option>${pls.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div>
      <div class="form-row">
        <div class="form-group"><label>Orientação</label>
          <select id="ns-ori"><option value="landscape">Paisagem (16:9)</option><option value="portrait">Retrato (9:16)</option></select></div>
        <div class="form-group"><label>Resolução</label><input id="ns-res" value="1920x1080"></div>
      </div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="createScreen()">Criar Tela</button>`);

  } else if (page === 'playlists') {
    Modal.open('Nova Playlist', `
      <div class="form-group"><label>Nome</label><input id="np-name" placeholder="Ex: Recepção - Manhã"></div>
      <div class="form-group"><label>Descrição</label><input id="np-desc" placeholder="Opcional"></div>
      <div class="form-group"><label class="checkbox-label"><input type="checkbox" id="np-loop" checked> Loop automático</label></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="createPlaylist()">Criar Playlist</button>`);

  } else if (page === 'media') {
    Modal.open('Adicionar Conteúdo', `
      <div class="tabs" id="media-tabs">
        <button class="tab active" onclick="switchMediaTab('upload',this)">📁 Upload de Arquivo</button>
        <button class="tab" onclick="switchMediaTab('url',this)">🌐 URL / Site</button>
        <button class="tab" onclick="switchMediaTab('html',this)">📄 HTML</button>
      </div>
      <div id="media-tab-content">${uploadTabHtml()}</div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="submitMedia()">Adicionar</button>`, 'modal-lg');

  } else if (page === 'schedules') {
    const [screens, pls] = await Promise.all([api.get('/screens'), api.get('/playlists')]);
    showScheduleModal({}, screens, pls);

  } else if (page === 'users') {
    Modal.open('Novo Usuário', `
      <div class="form-group"><label>Nome</label><input id="nu-name" placeholder="Nome completo"></div>
      <div class="form-group"><label>Email</label><input id="nu-email" type="email" placeholder="email@empresa.com"></div>
      <div class="form-group"><label>Senha</label><input id="nu-pass" type="password" placeholder="Mínimo 6 caracteres"></div>
      <div class="form-group"><label>Perfil</label>
        <select id="nu-role"><option value="editor">Editor</option><option value="admin">Administrador</option></select></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="createUser()">Criar Usuário</button>`);
  }
}

function uploadTabHtml() {
  return `
    <div class="form-group"><label>Nome do conteúdo</label><input id="m-name" placeholder="Ex: Banner Boas-vindas"></div>
    <div class="upload-zone" id="upload-zone" onclick="document.getElementById('m-file').click()">
      <input type="file" id="m-file" accept="image/*,video/mp4,video/webm,application/pdf" onchange="onFileSelect(this)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
      <p id="upload-label">Clique ou arraste um arquivo aqui</p>
      <p class="text-xs text-muted">JPG, PNG, GIF, MP4, WebM, PDF • Máx 200MB</p>
    </div>
    <div class="form-group"><label>Duração (segundos)</label><input id="m-dur" type="number" value="10" min="1" max="3600"></div>`;
}

window.onFileSelect = (input) => {
  if (input.files[0]) {
    document.getElementById('upload-label').textContent = '✅ ' + input.files[0].name;
    if (!document.getElementById('m-name').value) document.getElementById('m-name').value = input.files[0].name.replace(/\.[^.]+$/, '');
  }
};

window.switchMediaTab = (tab, el) => {
  document.querySelectorAll('#media-tabs .tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  const content = { 
    upload: uploadTabHtml(),
    url: `<div class="form-group"><label>Nome</label><input id="m-name" placeholder="Nome do conteúdo"></div>
          <div class="form-group"><label>URL</label><input id="m-url" type="url" placeholder="https://..."></div>
          <div class="form-group"><label>Tipo</label><select id="m-urltype"><option value="webpage">Página Web</option><option value="html">HTML externo</option></select></div>
          <div class="form-group"><label>Duração (segundos)</label><input id="m-dur" type="number" value="15" min="1"></div>`,
    html: `<div class="form-group"><label>Nome</label><input id="m-name" placeholder="Nome do conteúdo"></div>
           <div class="form-group"><label>Código HTML</label>
           <textarea id="m-html" style="height:200px;font-family:monospace;font-size:.8rem" placeholder='<div style="...">Seu conteúdo aqui</div>'></textarea></div>
           <div class="form-group"><label>Duração (segundos)</label><input id="m-dur" type="number" value="10" min="1"></div>`,
  };
  document.getElementById('media-tab-content').innerHTML = content[tab] || '';
  document.getElementById('media-tab-content').dataset.tab = tab;
};

window.submitMedia = async () => {
  const tab = document.getElementById('media-tab-content')?.dataset.tab || 'upload';
  const name = document.getElementById('m-name')?.value;
  const dur = document.getElementById('m-dur')?.value || 10;
  try {
    if (tab === 'upload') {
      const file = document.getElementById('m-file')?.files[0];
      if (!file) { toast('Selecione um arquivo', 'error'); return; }
      const fd = new FormData(); fd.append('file', file); fd.append('name', name || file.name); fd.append('duration', dur);
      await api.upload('/media/upload', fd);
    } else if (tab === 'url') {
      const url = document.getElementById('m-url')?.value;
      if (!url) { toast('Informe a URL', 'error'); return; }
      await api.post('/media/url', { name, url, type: document.getElementById('m-urltype').value, duration: dur });
    } else {
      const html = document.getElementById('m-html')?.value;
      if (!html) { toast('Informe o HTML', 'error'); return; }
      await api.post('/media/html', { name, html, duration: dur });
    }
    Modal.close(); toast('Conteúdo adicionado!'); renderPage('media');
  } catch(ex) { toast(ex.message, 'error'); }
};

window.createScreen = async () => {
  const name = document.getElementById('ns-name').value;
  if (!name) { toast('Informe o nome da tela', 'error'); return; }
  const r = await api.post('/screens', { name, location: document.getElementById('ns-loc').value, playlist_id: document.getElementById('ns-pl').value || null, orientation: document.getElementById('ns-ori').value, resolution: document.getElementById('ns-res').value });
  Modal.close(); toast(`Tela criada! Token: ${r.token.substring(0,8)}...`); renderPage('screens');
};
window.createPlaylist = async () => {
  const name = document.getElementById('np-name').value;
  if (!name) { toast('Informe o nome', 'error'); return; }
  await api.post('/playlists', { name, description: document.getElementById('np-desc').value, loop_mode: document.getElementById('np-loop').checked });
  Modal.close(); toast('Playlist criada!'); renderPage('playlists');
};
window.createUser = async () => {
  const name = document.getElementById('nu-name').value;
  const email = document.getElementById('nu-email').value;
  const password = document.getElementById('nu-pass').value;
  if (!name || !email || !password) { toast('Preencha todos os campos', 'error'); return; }
  await api.post('/users', { name, email, password, role: document.getElementById('nu-role').value });
  Modal.close(); toast('Usuário criado!'); renderPage('users');
};

// ===== INIT =====
checkAuth();
