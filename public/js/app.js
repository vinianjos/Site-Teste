// ===== API =====
const api = {
  async req(method, path, body, isForm) {
    const opts = { method, credentials: 'include', headers: {} };
    if (body && !isForm) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (isForm) opts.body = body;
    const r = await fetch('/api' + path, opts);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Erro desconhecido');
    return data;
  },
  get: (p) => api.req('GET', p),
  post: (p, b) => api.req('POST', p, b),
  put: (p, b) => api.req('PUT', p, b),
  del: (p) => api.req('DELETE', p),
  upload: (p, f) => api.req('POST', p, f, true),
};

// ===== STATE =====
let currentUser = null;
let currentPage = 'dashboard';

// ===== TOAST =====
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ===== MODAL =====
const Modal = {
  open(title, bodyHTML, footerHTML, cls = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHTML;
    document.getElementById('modal-footer').innerHTML = footerHTML || '';
    document.getElementById('modal').className = 'modal ' + cls;
    document.getElementById('modal-overlay').classList.remove('hidden');
  },
  close() { document.getElementById('modal-overlay').classList.add('hidden'); },
};

// ===== ROUTER =====
function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  const titles = { dashboard: 'Dashboard', screens: 'Telas', playlists: 'Playlists', media: 'Conteúdo', schedules: 'Agendamentos', users: 'Usuários' };
  document.getElementById('page-title').textContent = titles[page] || page;
  const btnLabels = { dashboard: null, screens: '+ Nova Tela', playlists: '+ Nova Playlist', media: '+ Adicionar Conteúdo', schedules: '+ Novo Agendamento', users: '+ Novo Usuário' };
  const btn = document.getElementById('topbar-action-btn');
  if (btnLabels[page]) { btn.textContent = btnLabels[page]; btn.style.display = ''; btn.onclick = () => Pages[page].create(); }
  else btn.style.display = 'none';
  Pages[page] && Pages[page].render();
}

// ===== AUTH =====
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
  document.querySelectorAll('.admin-only').forEach(el => el.style.display = currentUser.role === 'admin' ? '' : 'none');
  const hash = location.hash.replace('#', '') || 'dashboard';
  navigate(hash);
}

// ===== HELPERS =====
function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleString('pt-BR'); }
function fmtBytes(b) { if (!b) return '0 B'; const k = 1024; const s = ['B','KB','MB','GB']; const i = Math.floor(Math.log(b) / Math.log(k)); return (b / Math.pow(k, i)).toFixed(1) + ' ' + s[i]; }
function mediaIcon(type) { return { image: '🖼️', video: '🎬', html: '📄', webpage: '🌐', document: '📑' }[type] || '📁'; }
function dayLabel(d) { return { mon:'Seg', tue:'Ter', wed:'Qua', thu:'Qui', fri:'Sex', sat:'Sáb', sun:'Dom' }[d] || d; }

function confirmDel(msg, fn) {
  Modal.open('Confirmar exclusão',
    `<p style="color:var(--text-muted)">${msg}</p>`,
    `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
     <button class="btn btn-danger" id="confirm-del-btn">Excluir</button>`
  );
  document.getElementById('confirm-del-btn').onclick = async () => { Modal.close(); await fn(); };
}

function buildSelect(options, val, placeholder = 'Selecione...') {
  return `<option value="">${placeholder}</option>` +
    options.map(o => `<option value="${o.id}" ${o.id == val ? 'selected' : ''}>${o.name}</option>`).join('');
}


// ===== PAGE: DASHBOARD =====
const Pages = {};
Pages.dashboard = {
  async render() {
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const s = await api.get('/dashboard/stats');
    el.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card" style="--accent-color:#4f46e5">
          <div class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>
          <div class="stat-value">${s.screens}</div>
          <div class="stat-label">Telas cadastradas</div>
          <div class="stat-sub">${s.online} online agora</div>
        </div>
        <div class="stat-card" style="--accent-color:#10b981">
          <div class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
          <div class="stat-value">${s.online}</div>
          <div class="stat-label">Telas online</div>
          <div class="stat-sub">${s.screens - s.online} offline</div>
        </div>
        <div class="stat-card" style="--accent-color:#f59e0b">
          <div class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div>
          <div class="stat-value">${s.playlists}</div>
          <div class="stat-label">Playlists</div>
          <div class="stat-sub">${s.schedules} agendamentos ativos</div>
        </div>
        <div class="stat-card" style="--accent-color:#06b6d4">
          <div class="stat-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>
          <div class="stat-value">${s.media}</div>
          <div class="stat-label">Arquivos de mídia</div>
          <div class="stat-sub">${fmtBytes(s.storage)} usados</div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">Telas recentes</span>
          <a href="#screens" class="btn btn-sm btn-secondary" onclick="navigate('screens')">Ver todas</a>
        </div>
        <div class="table-wrapper">
          <table>
            <thead><tr><th>Nome</th><th>Status</th><th>Localização</th><th>Playlist</th><th>Último acesso</th></tr></thead>
            <tbody>
              ${s.recentScreens.length ? s.recentScreens.map(sc => `
                <tr>
                  <td><strong>${sc.name}</strong></td>
                  <td><span class="badge badge-${sc.status === 'online' ? 'online' : 'offline'}">${sc.status}</span></td>
                  <td>${sc.location || '—'}</td>
                  <td>${sc.playlist_name || '<span class="text-muted">Nenhuma</span>'}</td>
                  <td>${fmtDate(sc.last_seen)}</td>
                </tr>`).join('') : '<tr><td colspan="5" class="text-muted" style="text-align:center;padding:2rem">Nenhuma tela cadastrada</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  }
};


// ===== PAGE: SCREENS =====
Pages.screens = {
  async render() {
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const screens = await api.get('/screens');
    if (!screens.length) {
      el.innerHTML = `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
        <h3>Nenhuma tela cadastrada</h3>
        <p>Clique em "+ Nova Tela" para começar</p></div>`;
      return;
    }
    el.innerHTML = `<div class="screens-grid">${screens.map(sc => `
      <div class="screen-card">
        <div class="screen-card-header">
          <div class="screen-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></div>
          <span class="badge badge-${sc.status === 'online' ? 'online' : 'offline'}">${sc.status}</span>
        </div>
        <div class="screen-name">${sc.name}</div>
        <div class="screen-location"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>${sc.location || 'Sem localização'}</div>
        <div class="screen-playlist"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M9 18V5l12-2v13"/></svg>${sc.playlist_name || 'Sem playlist'}</div>
        <div class="screen-token-box">
          <span class="token-val" title="${sc.token}">${sc.token}</span>
          <button class="btn-icon" style="width:24px;height:24px" title="Copiar token" onclick="navigator.clipboard.writeText('${sc.token}').then(()=>toast('Token copiado!'))">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          </button>
        </div>
        <div style="display:flex;gap:.5rem;margin-top:.25rem">
          <button class="btn btn-sm btn-secondary" style="flex:1" onclick="Pages.screens.openPlayer(${sc.id},'${sc.token}')">▶ Player</button>
          <button class="btn btn-sm btn-secondary" onclick="Pages.screens.edit(${sc.id})">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="Pages.screens.del(${sc.id},'${sc.name}')">🗑</button>
        </div>
      </div>`).join('')}</div>`;
  },

  openPlayer(id, token) {
    window.open(`/player.html?token=${token}`, `screen_${id}`, 'width=1280,height=720');
  },

  async create() {
    const playlists = await api.get('/playlists');
    Modal.open('Nova Tela', `
      <div class="form-group"><label>Nome *</label><input id="sc-name" type="text" placeholder="Ex: Recepção Principal"></div>
      <div class="form-row">
        <div class="form-group"><label>Localização</label><input id="sc-loc" type="text" placeholder="Ex: Andar 2"></div>
        <div class="form-group"><label>Orientação</label><select id="sc-ori"><option value="landscape">Paisagem</option><option value="portrait">Retrato</option></select></div>
      </div>
      <div class="form-group"><label>Playlist padrão</label><select id="sc-pl">${buildSelect(playlists, '')}</select></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.screens._save()">Criar Tela</button>`);
  },

  async _save(id) {
    const name = document.getElementById('sc-name').value.trim();
    if (!name) return toast('Nome obrigatório', 'error');
    const body = { name, location: document.getElementById('sc-loc').value, orientation: document.getElementById('sc-ori').value, playlist_id: document.getElementById('sc-pl').value || null };
    try {
      if (id) { await api.put(`/screens/${id}`, body); toast('Tela atualizada!'); }
      else { const r = await api.post('/screens', body); toast(`Tela criada! Token: ${r.token}`); }
      Modal.close(); Pages.screens.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  async edit(id) {
    const sc = await api.get(`/screens/${id}`);
    const playlists = await api.get('/playlists');
    Modal.open('Editar Tela', `
      <div class="form-group"><label>Nome *</label><input id="sc-name" type="text" value="${sc.name}"></div>
      <div class="form-row">
        <div class="form-group"><label>Localização</label><input id="sc-loc" type="text" value="${sc.location || ''}"></div>
        <div class="form-group"><label>Orientação</label><select id="sc-ori"><option value="landscape" ${sc.orientation==='landscape'?'selected':''}>Paisagem</option><option value="portrait" ${sc.orientation==='portrait'?'selected':''}>Retrato</option></select></div>
      </div>
      <div class="form-group"><label>Playlist padrão</label><select id="sc-pl">${buildSelect(playlists, sc.playlist_id)}</select></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.screens._save(${id})">Salvar</button>`);
  },

  del(id, name) {
    confirmDel(`Remover a tela <strong>${name}</strong>?`, async () => {
      await api.del(`/screens/${id}`); toast('Tela removida'); Pages.screens.render();
    });
  }
};


// ===== PAGE: MEDIA =====
Pages.media = {
  filter: 'all',
  search: '',

  async render() {
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const items = await api.get(`/media?type=${this.filter}&search=${encodeURIComponent(this.search)}`);
    el.innerHTML = `
      <div class="filter-bar">
        <input type="text" placeholder="Buscar conteúdo..." value="${this.search}" oninput="Pages.media.search=this.value;clearTimeout(Pages.media._t);Pages.media._t=setTimeout(()=>Pages.media.render(),350)">
        <select onchange="Pages.media.filter=this.value;Pages.media.render()">
          <option value="all" ${this.filter==='all'?'selected':''}>Todos os tipos</option>
          <option value="image" ${this.filter==='image'?'selected':''}>Imagens</option>
          <option value="video" ${this.filter==='video'?'selected':''}>Vídeos</option>
          <option value="html" ${this.filter==='html'?'selected':''}>HTML</option>
          <option value="webpage" ${this.filter==='webpage'?'selected':''}>Páginas Web</option>
        </select>
      </div>
      ${!items.length ? '<div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><h3>Nenhum conteúdo encontrado</h3><p>Clique em "+ Adicionar Conteúdo" para começar</p></div>' :
      `<div class="media-grid">${items.map(m => `
        <div class="media-card" title="${m.name}">
          <div class="media-thumb">
            ${m.type === 'image' && m.url ? `<img src="${m.url}" alt="${m.name}" loading="lazy">` :
              m.type === 'video' && m.url ? `<video src="${m.url}" muted></video>` :
              `<div class="media-thumb-icon">${mediaIcon(m.type)}</div>`}
          </div>
          <div class="media-info">
            <div class="media-name">${m.name}</div>
            <div class="media-meta">${m.type.toUpperCase()} · ${m.duration}s · ${fmtBytes(m.size)}</div>
            <div style="display:flex;gap:.3rem;margin-top:.5rem">
              <button class="btn btn-sm btn-secondary" style="flex:1" onclick="Pages.media.edit(${m.id})">✏️ Editar</button>
              <button class="btn btn-sm btn-danger" onclick="Pages.media.del(${m.id},'${m.name.replace(/'/g,"\\'")}')">🗑</button>
            </div>
          </div>
        </div>`).join('')}</div>`}`;
  },

  create() {
    Modal.open('Adicionar Conteúdo', `
      <div class="tabs" id="media-tabs">
        <button class="tab active" onclick="Pages.media._tab('upload',this)">Upload de Arquivo</button>
        <button class="tab" onclick="Pages.media._tab('url',this)">URL / Site</button>
        <button class="tab" onclick="Pages.media._tab('html',this)">HTML Personalizado</button>
      </div>
      <div id="media-tab-upload">
        <div class="upload-zone" id="drop-zone">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <p>Arraste arquivos aqui ou <strong>clique para selecionar</strong></p>
          <p class="text-sm text-muted" style="margin-top:.25rem">Imagens, vídeos (máx. 200MB)</p>
          <input type="file" id="file-input" accept="image/*,video/*" multiple>
        </div>
        <div class="form-group mt-2"><label>Nome</label><input id="m-name-upload" type="text" placeholder="Nome do conteúdo (opcional)"></div>
        <div class="form-group"><label>Duração (segundos)</label><input id="m-dur-upload" type="number" value="10" min="1" max="3600"></div>
      </div>
      <div id="media-tab-url" class="hidden">
        <div class="form-group"><label>Nome *</label><input id="m-name-url" type="text" placeholder="Ex: Site da empresa"></div>
        <div class="form-group"><label>URL *</label><input id="m-url" type="url" placeholder="https://..."></div>
        <div class="form-group"><label>Tipo</label><select id="m-type-url"><option value="webpage">Página Web (iframe)</option></select></div>
        <div class="form-group"><label>Duração (segundos)</label><input id="m-dur-url" type="number" value="30" min="5"></div>
      </div>
      <div id="media-tab-html" class="hidden">
        <div class="form-group"><label>Nome *</label><input id="m-name-html" type="text" placeholder="Ex: Aviso de reunião"></div>
        <div class="form-group"><label>Duração (segundos)</label><input id="m-dur-html" type="number" value="10" min="1"></div>
        <div class="form-group"><label>Conteúdo HTML</label>
          <textarea id="m-html" style="min-height:160px;font-family:monospace;font-size:.8rem" placeholder="<div style=&quot;...&quot;>Seu conteúdo aqui</div>"></textarea>
          <p class="form-hint">Use width:100vw; height:100vh para ocupar a tela toda</p>
        </div>
      </div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.media._saveNew()">Adicionar</button>`, 'modal modal-lg');

    // Bind file input + drop
    const zone = document.getElementById('drop-zone');
    const inp = document.getElementById('file-input');
    zone.onclick = () => inp.click();
    zone.ondragover = e => { e.preventDefault(); zone.classList.add('dragover'); };
    zone.ondragleave = () => zone.classList.remove('dragover');
    zone.ondrop = e => { e.preventDefault(); zone.classList.remove('dragover'); inp.files = e.dataTransfer.files; zone.querySelector('p').textContent = `${inp.files.length} arquivo(s) selecionado(s)`; };
    inp.onchange = () => { zone.querySelector('p').textContent = `${inp.files.length} arquivo(s) selecionado(s)`; };
  },

  _tab(name, btn) {
    ['upload','url','html'].forEach(t => { document.getElementById(`media-tab-${t}`).classList.toggle('hidden', t !== name); });
    document.querySelectorAll('#media-tabs .tab').forEach(b => b.classList.toggle('active', b === btn));
  },

  async _saveNew() {
    const active = [...document.querySelectorAll('#media-tabs .tab')].findIndex(b => b.classList.contains('active'));
    try {
      if (active === 0) {
        const files = document.getElementById('file-input').files;
        if (!files.length) return toast('Selecione ao menos um arquivo', 'error');
        for (const f of files) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('name', document.getElementById('m-name-upload').value || f.name);
          fd.append('duration', document.getElementById('m-dur-upload').value);
          await api.upload('/media/upload', fd);
        }
        toast(`${files.length} arquivo(s) adicionado(s)!`);
      } else if (active === 1) {
        const name = document.getElementById('m-name-url').value.trim();
        const url = document.getElementById('m-url').value.trim();
        if (!name || !url) return toast('Nome e URL obrigatórios', 'error');
        await api.post('/media/url', { name, url, type: document.getElementById('m-type-url').value, duration: +document.getElementById('m-dur-url').value });
        toast('Conteúdo adicionado!');
      } else {
        const name = document.getElementById('m-name-html').value.trim();
        const html = document.getElementById('m-html').value.trim();
        if (!name || !html) return toast('Nome e HTML obrigatórios', 'error');
        await api.post('/media/html', { name, html, duration: +document.getElementById('m-dur-html').value });
        toast('HTML adicionado!');
      }
      Modal.close(); Pages.media.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  async edit(id) {
    const m = await api.get(`/media/${id}`);
    Modal.open('Editar Conteúdo', `
      <div class="form-group"><label>Nome</label><input id="m-edit-name" type="text" value="${m.name}"></div>
      <div class="form-group"><label>Duração (segundos)</label><input id="m-edit-dur" type="number" value="${m.duration}" min="1"></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.media._saveEdit(${id})">Salvar</button>`);
  },

  async _saveEdit(id) {
    try {
      await api.put(`/media/${id}`, { name: document.getElementById('m-edit-name').value, duration: +document.getElementById('m-edit-dur').value });
      toast('Conteúdo atualizado!'); Modal.close(); Pages.media.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  del(id, name) {
    confirmDel(`Remover o conteúdo <strong>${name}</strong>?`, async () => {
      await api.del(`/media/${id}`); toast('Conteúdo removido'); Pages.media.render();
    });
  }
};


// ===== PAGE: PLAYLISTS =====
Pages.playlists = {
  async render() {
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const pls = await api.get('/playlists');
    el.innerHTML = `
      <div class="card">
        <div class="table-wrapper">
          <table>
            <thead><tr><th>Nome</th><th>Itens</th><th>Loop</th><th>Criado por</th><th>Criado em</th><th></th></tr></thead>
            <tbody>
              ${!pls.length ? '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:2rem">Nenhuma playlist criada</td></tr>' :
              pls.map(p => `<tr>
                <td><strong>${p.name}</strong>${p.description ? `<br><span class="text-xs text-muted">${p.description}</span>` : ''}</td>
                <td>${p.item_count} item(s)</td>
                <td>${p.loop_mode ? '🔁 Sim' : '—'}</td>
                <td>${p.creator || '—'}</td>
                <td>${fmtDate(p.created_at)}</td>
                <td style="display:flex;gap:.25rem;justify-content:flex-end">
                  <button class="btn btn-sm btn-secondary" onclick="Pages.playlists.openEditor(${p.id})">✏️ Editar</button>
                  <button class="btn btn-sm btn-danger" onclick="Pages.playlists.del(${p.id},'${p.name.replace(/'/g,"\\'")}')">🗑</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  create() {
    Modal.open('Nova Playlist', `
      <div class="form-group"><label>Nome *</label><input id="pl-name" type="text" placeholder="Ex: Comunicados Internos"></div>
      <div class="form-group"><label>Descrição</label><input id="pl-desc" type="text" placeholder="Opcional"></div>
      <div class="form-row">
        <div class="form-group"><label class="checkbox-label"><input type="checkbox" id="pl-loop" checked> Repetir em loop</label></div>
        <div class="form-group"><label class="checkbox-label"><input type="checkbox" id="pl-shuffle"> Ordem aleatória</label></div>
      </div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.playlists._save()">Criar</button>`);
  },

  async _save(id) {
    const name = document.getElementById('pl-name').value.trim();
    if (!name) return toast('Nome obrigatório', 'error');
    const body = { name, description: document.getElementById('pl-desc').value, loop_mode: document.getElementById('pl-loop').checked, shuffle: document.getElementById('pl-shuffle').checked };
    try {
      if (id) await api.put(`/playlists/${id}`, body);
      else await api.post('/playlists', body);
      toast(id ? 'Playlist atualizada!' : 'Playlist criada!');
      Modal.close(); Pages.playlists.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  async openEditor(id) {
    const [pl, allMedia] = await Promise.all([api.get(`/playlists/${id}`), api.get('/media')]);
    let items = [...pl.items];

    const renderItems = () => {
      document.getElementById('pl-editor-items').innerHTML = !items.length
        ? '<p class="text-muted text-sm" style="padding:.5rem">Nenhum item. Adicione do painel ao lado.</p>'
        : items.map((it, i) => `
          <div class="drag-item" draggable="true" data-i="${i}">
            <span class="drag-handle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="9" cy="7" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="17" r="1"/></svg></span>
            <span style="flex:1">${mediaIcon(it.media_type || it.type)} ${it.media_name || it.name || 'Item'}</span>
            <input type="number" value="${it.duration}" min="1" max="3600" style="width:60px;padding:.25rem .4rem;font-size:.8rem;background:var(--bg);border:1px solid var(--border);border-radius:4px;color:var(--text)" onchange="items[${i}].duration=+this.value">
            <span class="text-xs text-muted">s</span>
            <button class="btn-icon" style="width:24px;height:24px" onclick="items.splice(${i},1);renderItems()">✕</button>
          </div>`).join('');

      // drag-drop reorder
      document.querySelectorAll('#pl-editor-items .drag-item').forEach(el => {
        el.ondragstart = e => e.dataTransfer.setData('text/plain', el.dataset.i);
        el.ondragover = e => { e.preventDefault(); el.classList.add('drag-over'); };
        el.ondragleave = () => el.classList.remove('drag-over');
        el.ondrop = e => {
          e.preventDefault(); el.classList.remove('drag-over');
          const from = +e.dataTransfer.getData('text/plain'), to = +el.dataset.i;
          if (from !== to) { const [moved] = items.splice(from, 1); items.splice(to, 0, moved); renderItems(); }
        };
      });
    };

    Modal.open(`Editar Playlist: ${pl.name}`, `
      <div style="display:grid;grid-template-columns:1fr 260px;gap:1rem;height:55vh">
        <div style="display:flex;flex-direction:column;gap:.5rem">
          <div style="font-size:.75rem;font-weight:600;color:var(--text-muted);text-transform:uppercase">Itens da playlist</div>
          <div id="pl-editor-items" class="drag-list" style="flex:1;overflow-y:auto;border:1px solid var(--border);border-radius:8px;padding:.5rem;background:var(--bg)"></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:.5rem">
          <div style="font-size:.75rem;font-weight:600;color:var(--text-muted);text-transform:uppercase">Biblioteca de conteúdo</div>
          <input type="text" placeholder="Buscar..." id="pl-media-search" style="font-size:.8rem" oninput="Pages.playlists._filterPicker(this.value,'${id}')">
          <div id="pl-media-picker" style="flex:1;overflow-y:auto;border:1px solid var(--border);border-radius:8px;padding:.4rem;background:var(--bg)">
            ${allMedia.map(m => `
              <div class="picker-item" onclick="items.push({media_id:${m.id},media_name:'${m.name.replace(/'/g,"\\'")}',media_type:'${m.type}',type:'media',duration:${m.duration}});renderItems()">
                <span class="picker-icon">${mediaIcon(m.type)}</span>
                <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.name}</span>
                <span class="text-xs text-muted">${m.duration}s</span>
              </div>`).join('') || '<p class="text-muted text-sm" style="padding:.5rem">Nenhum conteúdo</p>'}
          </div>
        </div>
      </div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.playlists._saveItems(${id},items)">Salvar playlist</button>`, 'modal modal-xl');

    renderItems();
    window.items = items; window.renderItems = renderItems;
  },

  _filterPicker(q) {
    document.querySelectorAll('#pl-media-picker .picker-item').forEach(el => {
      el.style.display = el.textContent.toLowerCase().includes(q.toLowerCase()) ? '' : 'none';
    });
  },

  async _saveItems(id, items) {
    try {
      await api.put(`/playlists/${id}/items`, { items });
      toast('Playlist salva!'); Modal.close(); Pages.playlists.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  del(id, name) {
    confirmDel(`Remover a playlist <strong>${name}</strong>?`, async () => {
      await api.del(`/playlists/${id}`); toast('Playlist removida'); Pages.playlists.render();
    });
  }
};


// ===== PAGE: SCHEDULES =====
Pages.schedules = {
  async render() {
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const scheds = await api.get('/schedules');
    el.innerHTML = `
      <div class="card">
        <div class="table-wrapper">
          <table>
            <thead><tr><th>Nome</th><th>Tela</th><th>Playlist</th><th>Horário</th><th>Dias</th><th>Status</th><th></th></tr></thead>
            <tbody>
              ${!scheds.length ? '<tr><td colspan="7" class="text-muted" style="text-align:center;padding:2rem">Nenhum agendamento criado</td></tr>' :
              scheds.map(s => `<tr>
                <td><strong>${s.name}</strong></td>
                <td>${s.screen_name || '—'}</td>
                <td>${s.playlist_name || '—'}</td>
                <td>${s.start_time} → ${s.end_time}</td>
                <td>${JSON.parse(s.days || '[]').map(dayLabel).join(', ')}</td>
                <td><span class="badge badge-${s.active ? 'online' : 'offline'}">${s.active ? 'ativo' : 'inativo'}</span></td>
                <td style="display:flex;gap:.25rem;justify-content:flex-end">
                  <button class="btn btn-sm btn-secondary" onclick="Pages.schedules.edit(${s.id})">✏️</button>
                  <button class="btn btn-sm btn-${s.active ? 'warning' : 'success'}" onclick="Pages.schedules.toggle(${s.id},${s.active})">${s.active ? '⏸' : '▶'}</button>
                  <button class="btn btn-sm btn-danger" onclick="Pages.schedules.del(${s.id},'${s.name.replace(/'/g,"\\'")}')">🗑</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async _form(data = {}) {
    const [screens, playlists] = await Promise.all([api.get('/screens'), api.get('/playlists')]);
    const days = ['mon','tue','wed','thu','fri','sat','sun'];
    const selDays = data.days ? JSON.parse(data.days) : ['mon','tue','wed','thu','fri'];
    return `
      <div class="form-group"><label>Nome *</label><input id="sch-name" type="text" value="${data.name || ''}" placeholder="Ex: Manhã - Recepção"></div>
      <div class="form-row">
        <div class="form-group"><label>Tela *</label><select id="sch-screen">${buildSelect(screens, data.screen_id)}</select></div>
        <div class="form-group"><label>Playlist *</label><select id="sch-playlist">${buildSelect(playlists, data.playlist_id)}</select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Início</label><input id="sch-start" type="time" value="${data.start_time || '08:00'}"></div>
        <div class="form-group"><label>Fim</label><input id="sch-end" type="time" value="${data.end_time || '18:00'}"></div>
        <div class="form-group"><label>Prioridade</label><input id="sch-prio" type="number" value="${data.priority || 0}" min="0" max="100"></div>
      </div>
      <div class="form-group"><label>Dias da semana</label>
        <div class="checkbox-group">
          ${days.map(d => `<label class="checkbox-label"><input type="checkbox" name="sch-day" value="${d}" ${selDays.includes(d) ? 'checked' : ''}> ${dayLabel(d)}</label>`).join('')}
        </div>
      </div>`;
  },

  async create() {
    Modal.open('Novo Agendamento', await this._form(),
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.schedules._save()">Criar</button>`);
  },

  async edit(id) {
    const s = await api.get(`/schedules/${id}`);
    Modal.open('Editar Agendamento', await this._form(s),
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.schedules._save(${id})">Salvar</button>`);
  },

  async _save(id) {
    const name = document.getElementById('sch-name').value.trim();
    const screen_id = document.getElementById('sch-screen').value;
    const playlist_id = document.getElementById('sch-playlist').value;
    if (!name || !screen_id || !playlist_id) return toast('Nome, tela e playlist são obrigatórios', 'error');
    const days = [...document.querySelectorAll('input[name="sch-day"]:checked')].map(i => i.value);
    const body = { name, screen_id: +screen_id, playlist_id: +playlist_id, start_time: document.getElementById('sch-start').value, end_time: document.getElementById('sch-end').value, days, priority: +document.getElementById('sch-prio').value };
    try {
      if (id) await api.put(`/schedules/${id}`, body); else await api.post('/schedules', body);
      toast(id ? 'Agendamento atualizado!' : 'Agendamento criado!'); Modal.close(); Pages.schedules.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  async toggle(id, active) {
    try { await api.put(`/schedules/${id}`, { active: !active }); toast(active ? 'Agendamento pausado' : 'Agendamento ativado'); Pages.schedules.render(); }
    catch (e) { toast(e.message, 'error'); }
  },

  del(id, name) {
    confirmDel(`Remover o agendamento <strong>${name}</strong>?`, async () => {
      await api.del(`/schedules/${id}`); toast('Agendamento removido'); Pages.schedules.render();
    });
  }
};

// ===== PAGE: USERS =====
Pages.users = {
  async render() {
    if (currentUser.role !== 'admin') { document.getElementById('content').innerHTML = '<div class="alert alert-error">Acesso restrito a administradores.</div>'; return; }
    const el = document.getElementById('content');
    el.innerHTML = '<p class="text-muted">Carregando...</p>';
    const users = await api.get('/users');
    el.innerHTML = `
      <div class="card">
        <div class="table-wrapper">
          <table>
            <thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>Criado em</th><th></th></tr></thead>
            <tbody>
              ${users.map(u => `<tr>
                <td><strong>${u.name}</strong></td>
                <td>${u.email}</td>
                <td><span class="badge badge-${u.role === 'admin' ? 'primary' : 'offline'}">${u.role === 'admin' ? 'Administrador' : 'Editor'}</span></td>
                <td>${fmtDate(u.created_at)}</td>
                <td style="display:flex;gap:.25rem;justify-content:flex-end">
                  <button class="btn btn-sm btn-secondary" onclick="Pages.users.edit(${u.id})">✏️</button>
                  ${u.id !== currentUser.id ? `<button class="btn btn-sm btn-danger" onclick="Pages.users.del(${u.id},'${u.name.replace(/'/g,"\\'")}')">🗑</button>` : ''}
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  create() {
    Modal.open('Novo Usuário', `
      <div class="form-group"><label>Nome *</label><input id="u-name" type="text"></div>
      <div class="form-group"><label>Email *</label><input id="u-email" type="email"></div>
      <div class="form-group"><label>Senha *</label><input id="u-pass" type="password"></div>
      <div class="form-group"><label>Perfil</label><select id="u-role"><option value="editor">Editor</option><option value="admin">Administrador</option></select></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.users._save()">Criar</button>`);
  },

  async edit(id) {
    const users = await api.get('/users');
    const u = users.find(x => x.id === id);
    Modal.open('Editar Usuário', `
      <div class="form-group"><label>Nome</label><input id="u-name" type="text" value="${u.name}"></div>
      <div class="form-group"><label>Email</label><input id="u-email" type="email" value="${u.email}"></div>
      <div class="form-group"><label>Nova Senha</label><input id="u-pass" type="password" placeholder="Deixe em branco para manter"></div>
      <div class="form-group"><label>Perfil</label><select id="u-role"><option value="editor" ${u.role==='editor'?'selected':''}>Editor</option><option value="admin" ${u.role==='admin'?'selected':''}>Administrador</option></select></div>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancelar</button>
       <button class="btn btn-primary" onclick="Pages.users._save(${id})">Salvar</button>`);
  },

  async _save(id) {
    const name = document.getElementById('u-name').value.trim();
    const email = document.getElementById('u-email').value.trim();
    const password = document.getElementById('u-pass').value;
    if (!name || !email) return toast('Nome e email obrigatórios', 'error');
    if (!id && !password) return toast('Senha obrigatória', 'error');
    const body = { name, email, role: document.getElementById('u-role').value };
    if (password) body.password = password;
    try {
      if (id) await api.put(`/users/${id}`, body); else await api.post('/users', body);
      toast(id ? 'Usuário atualizado!' : 'Usuário criado!'); Modal.close(); Pages.users.render();
    } catch (e) { toast(e.message, 'error'); }
  },

  del(id, name) {
    confirmDel(`Remover o usuário <strong>${name}</strong>?`, async () => {
      await api.del(`/users/${id}`); toast('Usuário removido'); Pages.users.render();
    });
  }
};


// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  // Login form
  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    const err = document.getElementById('login-error');
    btn.disabled = true; btn.textContent = 'Entrando...';
    err.classList.add('hidden');
    try {
      await api.post('/auth/login', { email: document.getElementById('login-email').value, password: document.getElementById('login-password').value });
      currentUser = await api.get('/auth/me');
      showApp();
    } catch (ex) {
      err.textContent = ex.message; err.classList.remove('hidden');
    } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
  };

  // Logout
  document.getElementById('logout-btn').onclick = async () => {
    await api.post('/auth/logout').catch(() => {});
    currentUser = null; showLogin();
  };

  // Modal close
  document.getElementById('modal-close').onclick = Modal.close;
  document.getElementById('modal-overlay').onclick = (e) => { if (e.target.id === 'modal-overlay') Modal.close(); };

  // Sidebar toggle (mobile)
  document.getElementById('sidebar-open').onclick = () => document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-close').onclick = () => document.getElementById('sidebar').classList.remove('open');

  // Nav links
  document.querySelectorAll('.nav-item[data-page]').forEach(a => {
    a.onclick = (e) => {
      e.preventDefault();
      document.getElementById('sidebar').classList.remove('open');
      navigate(a.dataset.page);
      history.pushState(null, '', '#' + a.dataset.page);
    };
  });

  window.onpopstate = () => navigate(location.hash.replace('#', '') || 'dashboard');

  // Check auth and boot
  checkAuth();
});
