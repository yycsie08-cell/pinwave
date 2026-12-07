/* PINWAVE × Supabase 同步層
 * 頁面照舊讀寫 localStorage（esp32lab.*）；這裡負責
 *   1) 登入狀態（Supabase Auth：Email／密碼、Google、忘記密碼）
 *   2) 開頁時把雲端資料拉下來寫進 localStorage（pull）
 *   3) 頁面存檔後，把差異推回雲端（afterSave → push）
 * 權限全部由資料庫的 RLS／RPC 把關；這裡只是搬資料。publishable key 可以公開。 */
(function () {
  'use strict';
  var URL = 'https://rhfhuqahdblidybpdatd.supabase.co';
  var KEY = 'sb_publishable_FVM_qBfYqkwh0eTirafIHw_QfzoMj5C';
  var LS = 'esp32lab.';
  var STU_DOMAIN = 'students.pinwave.test';
  var ZERO = '00000000-0000-0000-0000-000000000000';

  function ld(k, d) { try { var v = JSON.parse(localStorage.getItem(LS + k)); return v == null ? d : v; } catch (e) { return d; } }
  function sv(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* 滿了就算了 */ } }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function isUuid(s) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s || ''); }
  function uuid4() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.random() * 256; });
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(iso) { if (!iso) return ''; var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function fmtStamp(iso) { if (!iso) return ''; var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function stuEmail(no) { return String(no).trim().toLowerCase() + '@' + STU_DOMAIN; }

  var P = window.PWDB = {
    URL: URL, KEY: KEY, on: false, err: null, uuid4: uuid4, isUuid: isUuid, stuEmail: stuEmail, STU_DOMAIN: STU_DOMAIN,
    meUuid: null, meU: null, profile: null, busy: 0
  };

  /* ================= 登入狀態 ================= */
  var sess = ld('sbsession', null);              // {at, rt, exp, uid}
  var store = ld('sbstore', {});                 // 其他已登入帳號的 session：{u: {at, rt, exp, uid}}
  function saveSess() { sv('sbsession', sess); sv('sbstore', store); }
  function setSess(j) {
    if (!j || !j.access_token) return null;
    var uid = (j.user && j.user.id) || (sess && sess.uid) || null;
    if (!uid) { try { uid = JSON.parse(atob(j.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) { /* ignore */ } }
    sess = { at: j.access_token, rt: j.refresh_token || (sess && sess.rt), exp: Date.now() + ((+j.expires_in || 3600) * 1000), uid: uid };
    saveSess(); return sess;
  }
  var refreshing = null;
  function refreshNow() {
    if (!sess || !sess.rt) return Promise.reject(new Error('no_session'));
    if (refreshing) return refreshing;
    refreshing = fetch(URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: sess.rt }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.msg || j.error_description || 'refresh_failed'); e.status = r.status; throw e; } return j; }); })
      .then(function (j) { refreshing = null; return setSess(j); }, function (e) { refreshing = null; throw e; });
    return refreshing;
  }
  function ensure() {
    if (!sess) return Promise.resolve();
    if (sess.exp - Date.now() > 60000) return Promise.resolve();
    return refreshNow().then(function () { }, function (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { sess = null; saveSess(); } throw e; });
  }
  function req(method, path, body, hdr, noAuth) {
    return ensure().then(function () {
      var h = { apikey: KEY };
      if (body !== undefined && body !== null) h['Content-Type'] = 'application/json';
      if (sess && !noAuth) h.Authorization = 'Bearer ' + sess.at;
      if (hdr) for (var k in hdr) h[k] = hdr[k];
      return fetch(URL + path, { method: method, headers: h, keepalive: !!P._unloading, body: body === undefined || body === null ? undefined : JSON.stringify(body) });
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* not json */ }
        if (!r.ok) {
          var e = new Error((j && (j.msg || j.message || j.error_description || j.error || j.hint)) || ('HTTP ' + r.status));
          e.status = r.status; e.body = j; e.code = (j && (j.error_code || j.code)) || ''; throw e;
        }
        return j;
      });
    });
  }
  function rest(method, table, qs, body, prefer) { return req(method, '/rest/v1/' + table + (qs ? '?' + qs : ''), body, prefer ? { Prefer: prefer } : null); }
  function rpc(fn, args) { return req('POST', '/rest/v1/rpc/' + fn, args || {}); }
  function upsert(table, rows, conflict) { return rest('POST', table, 'on_conflict=' + conflict, rows, 'resolution=merge-duplicates,return=minimal'); }
  function eq(v) { return 'eq.' + encodeURIComponent(v); }
  P.req = req; P.rest = rest; P.rpc = rpc;

  /* ---- Auth API（給登入頁、設定頁用） ---- */
  P.signInPassword = function (email, pw) {
    return req('POST', '/auth/v1/token?grant_type=password', { email: email, password: pw }, null, true).then(function (j) { setSess(j); return j; });
  };
  P.signUp = function (email, pw, data) {
    return req('POST', '/auth/v1/signup', { email: email, password: pw, data: data || {} }, null, true).then(function (j) { if (j && j.access_token) setSess(j); return j; });
  };
  P.recover = function (email) {
    return req('POST', '/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + '/login'), { email: email }, null, true);
  };
  P.setPassword = function (pw) { return req('PUT', '/auth/v1/user', { password: pw }); };
  P.googleUrl = function () { return URL + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(location.origin + '/login'); };
  P.hasSession = function () { return !!sess; };
  /* 從網址 # 取回 token（Google 登入、重設密碼連結）。回傳 {type} 或 null */
  P.ingestHash = function () {
    var h = location.hash || '';
    if (!/access_token=|error_description=/.test(h)) return null;
    var p = new URLSearchParams(h.slice(1));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    if (p.get('error_description')) return { error: p.get('error_description') };
    var tok = p.get('access_token'); if (!tok) return null;
    sess = null;
    setSess({ access_token: tok, refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in') });
    return { type: p.get('type') || 'login' };
  };
  /* 把目前的 session 記在「已登入帳號」清單，方便切換 */
  P.rememberCurrent = function (u) { if (sess && u) { store[u] = clone(sess); saveSess(); } };
  P.switchSession = function (u) {
    if (!store[u]) return Promise.reject(new Error('no_saved_session'));
    sess = clone(store[u]); saveSess();
    return refreshNow().then(function () { store[u] = clone(sess); saveSess(); return true; }, function (e) { delete store[u]; sess = null; saveSess(); throw e; });
  };
  P.signOut = function (u) {
    var s = sess, p = Promise.resolve();
    if (s) p = fetch(URL + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.at } }).catch(function () { });
    if (u) delete store[u];
    sess = null; saveSess(); P.on = false;
    return p;
  };
  P.signOutAll = function () {
    var all = Object.keys(store).map(function (k) { return store[k]; }); if (sess) all.push(sess);
    store = {}; sess = null; saveSess(); P.on = false;
    return Promise.all(all.map(function (s) { return fetch(URL + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.at } }).catch(function () { }); }));
  };
  P.storedUs = function () { return Object.keys(store); };

  /* ================= 資料轉換 ================= */
  var uuidByU = {}, uByUuid = {}, nameByUuid = {};
  var snap = {};        // 上次與雲端同步後的本機值（拿來做 diff）
  var docSnap = {};     // class_id|key -> JSON（雲端目前的文件內容）
  var raw = {};         // 拉下來的原始資料（推送時需要）
  var dirty = {}, flushing = false, flushTimer = null, queue = Promise.resolve();

  function uOf(p) { return p.student_no || p.email || p.id; }
  function isStudentProfile(p) { return p.role === 'student' && p.teacher_status === 'none'; }
  function toAcc(p) {
    var meta = p.meta || {}, stu = isStudentProfile(p);
    return {
      u: uOf(p), uuid: p.id, name: p.display_name || uOf(p), role: stu ? 'student' : 'teacher', admin: p.role === 'admin', email: p.email || '',
      on: !p.suspended && p.teacher_status !== 'rejected', pending: p.role !== 'admin' && p.teacher_status === 'pending',
      status: meta.status || (stu ? '在學' : ''), seat: p.seat_no || 0, home: meta.home || '', school: p.school || '',
      mustChange: !!meta.mustChange, made: fmtDate(p.created_at), last: p.last_seen ? fmtStamp(p.last_seen) : '', lastT: p.last_seen ? Date.parse(p.last_seen) : 0,
      google: !!meta.google, pw: ''
    };
  }
  var TASK_DEFAULT = function () { return { st: '未繳交', score: null }; };
  var WISH_ST = { open: '審核中', planned: '已排入', done: '已完成', declined: '不採用' };
  var WISH_ST_R = { '審核中': 'open', '已排入': 'planned', '已完成': 'done', '不採用': 'declined' };

  function build(R) {
    var L = {};
    // --- accounts
    uuidByU = {}; uByUuid = {}; nameByUuid = {};
    R.profiles.forEach(function (p) { var u = uOf(p); uuidByU[u] = p.id; uByUuid[p.id] = u; nameByUuid[p.id] = p.display_name || u; });
    L.accounts = R.profiles.map(toAcc);
    var meProf = R.profiles.filter(function (p) { return p.id === sess.uid; })[0];
    // --- classes
    var enr = {}; R.enrollments.forEach(function (e) { (enr[e.class_id] = enr[e.class_id] || []).push(e); });
    L.classes = R.classes.map(function (c) {
      var m = c.meta || {};
      return {
        id: c.id, name: c.name, sec: c.section || '', room: m.room || '', tid: uByUuid[c.teacher_id] || '', code: String(c.code || '').toLowerCase(),
        color: m.color || '#1E8FD6', arch: !!c.archived,
        students: (enr[c.id] || []).filter(function (e) { return uByUuid[e.student_id]; }).map(function (e) { return { id: uByUuid[e.student_id], seat: e.seat || 0, joined: fmtDate(e.joined_at) }; })
      };
    });
    // --- documents
    var tasks = [], posts = [], pcm = [], subsRaw = {}, gradesRaw = {};
    raw.docs = {};
    R.docs.forEach(function (d) {
      raw.docs[d.class_id + '|' + d.key] = d.data;
      var k = d.key;
      if (k === 'tasks' && Array.isArray(d.data)) tasks = tasks.concat(d.data);
      else if (k === 'posts' && Array.isArray(d.data)) posts = posts.concat(d.data);
      else if (k.indexOf('subs:') === 0) (subsRaw[d.class_id] = subsRaw[d.class_id] || {})[k.slice(5)] = d.data || {};
      else if (k.indexOf('grades:') === 0) (gradesRaw[d.class_id] = gradesRaw[d.class_id] || {})[k.slice(7)] = d.data || {};
      else if (k.indexOf('pcm:') === 0 && Array.isArray(d.data)) pcm = pcm.concat(d.data);
    });
    L.tasks = tasks; L.posts = posts; L.pcm = pcm;
    var subs = {}, byId = {}; L.classes.forEach(function (c) { byId[c.id] = c; });
    tasks.forEach(function (t) {
      subs[t.id] = {};
      var c = byId[t.cls];
      (c ? c.students : []).forEach(function (s) { subs[t.id][s.id] = TASK_DEFAULT(); });
    });
    Object.keys(subsRaw).forEach(function (cid) {
      Object.keys(subsRaw[cid]).forEach(function (suid) {
        var u = uByUuid[suid]; if (!u) return; var doc = subsRaw[cid][suid];
        Object.keys(doc).forEach(function (tid) {
          if (!subs[tid]) return; var e = doc[tid] || {}, base = subs[tid][u] || TASK_DEFAULT(), o = Object.assign({}, base, e);
          if (['未繳交', '進行中', '已繳交'].indexOf(o.st) < 0) o.st = '進行中';
          o.score = base.score; subs[tid][u] = o;
        });
      });
    });
    Object.keys(gradesRaw).forEach(function (cid) {
      Object.keys(gradesRaw[cid]).forEach(function (suid) {
        var u = uByUuid[suid]; if (!u) return; var doc = gradesRaw[cid][suid];
        Object.keys(doc).forEach(function (tid) {
          if (!subs[tid]) return; var g = doc[tid] || {}, e = subs[tid][u] || TASK_DEFAULT();
          e.score = g.score === undefined ? null : g.score;
          if (g.st && (g.ts || 0) >= (e.ts || 0)) e.st = g.st;
          subs[tid][u] = e;
        });
      });
    });
    L.subs = subs;
    // --- projects（只有摘要；內容要開專案時才抓）
    var lp = {}; ld('projects', []).forEach(function (p) { lp[p.id] = p; });
    var myU = meProf ? uOf(meProf) : '', pend = false, cloudIds = {};
    L.projects = R.projects.map(function (r) {
      var l = lp[r.id], upd = Date.parse(r.updated_at), keep = l && l.data && (l.updated || 0) >= upd - 1500;
      if (keep && (l.updated || 0) > upd + 1500) pend = true;
      var o = {
        id: r.id, owner: uByUuid[r.owner_id] || '', name: r.name, created: Date.parse(r.created_at), updated: keep ? Math.max(l.updated || 0, upd) : upd, thumb: r.thumb || '',
        nBoards: r.n_boards, nParts: r.n_parts, nWires: r.n_wires, data: keep ? l.data : null
      };
      if (r.task_id) o.task = r.task_id;
      if (!keep) o._stale = true;
      cloudIds[r.id] = 1; return o;
    });
    L._projSnap = R.projects.map(function (r) { return { id: r.id, owner: uByUuid[r.owner_id] || '', name: r.name, created: Date.parse(r.created_at), updated: Date.parse(r.updated_at), thumb: r.thumb || '', nBoards: r.n_boards, nParts: r.n_parts, nWires: r.n_wires, data: null, _stale: true }; });
    R.projects.forEach(function (r) { if (r.task_id) { var x = L._projSnap.filter(function (q) { return q.id === r.id; })[0]; x.task = r.task_id; } });
    // 本機有、雲端沒有：沒同步過的是剛建立還沒推上去的，要保留並補推；同步過的代表已在別處刪掉
    var synced = ld('pwsynced', []);
    ld('projects', []).forEach(function (p) {
      if (cloudIds[p.id] || !isUuid(p.id) || p.owner !== myU) return;
      if (synced.indexOf(p.id) < 0) { L.projects.push(p); pend = true; }
    });
    L._projDirty = pend; L._cloudIds = Object.keys(cloudIds);
    // --- wishes
    var votes = {}; R.votes.forEach(function (v) { (votes[v.wish_id] = votes[v.wish_id] || []).push(uByUuid[v.user_id] || v.user_id); });
    L.wishes = R.wishes.map(function (w) {
      return { id: w.id, by: uByUuid[w.user_id] || w.user_id, byName: nameByUuid[w.user_id] || '使用者', name: w.name, kind: w.kind, photo: w.photo || '', note: w.note || '', t: Date.parse(w.created_at), votes: votes[w.id] || [], st: WISH_ST[w.status] || '審核中' };
    });
    // --- global
    R.glob.forEach(function (g) { if (g.key === 'cfg') L.cfg = g.data; if (g.key === 'ann') L.ann = g.data; });
    L._me = meProf;
    return L;
  }

  function applyLocal(L) {
    var changed = false, meProf = L._me; delete L._me;
    var keys = ['accounts', 'classes', 'tasks', 'posts', 'subs', 'pcm', 'projects', 'wishes'];
    if (L.cfg !== undefined && L.cfg !== null) keys.push('cfg');
    if (L.ann !== undefined && L.ann !== null) keys.push('ann');
    keys.forEach(function (k) {
      var cur = ld(k, null);
      if (!same(cur, L[k])) { changed = true; sv(k, L[k]); }
      snap[k] = clone(k === 'projects' ? L._projSnap : L[k]);
    });
    sv('pwsynced', L._cloudIds || []);
    if (L._projDirty) { dirty.projects = 1; setTimeout(function () { schedule(300); }, 0); }
    Object.keys(raw.docs || {}).forEach(function (k) { docSnap[k] = JSON.stringify(raw.docs[k]); });
    if (meProf) {
      var acc = L.accounts.filter(function (a) { return a.uuid === meProf.id; })[0];
      P.meUuid = meProf.id; P.meU = acc.u; P.profile = meProf;
      var s = ld('session', null);
      var ns = { u: acc.u, name: acc.name, role: acc.role };
      if (!same(s, ns)) { sv('session', ns); changed = true; }
      sv('out', 0);
      var dev = ld('devAccts', []).filter(function (x) { return x.u !== acc.u; }); dev.unshift({ u: acc.u, name: acc.name, role: acc.role });
      var allowed = P.storedUs(); dev = dev.filter(function (x, i) { return i === 0 || allowed.indexOf(x.u) >= 0; });
      sv('devAccts', dev.slice(0, 6));
      P.rememberCurrent(acc.u);
    }
    return changed;
  }

  /* ================= 拉資料 ================= */
  var pulling = null;
  P.pull = function () {
    if (!sess) return Promise.resolve(false);
    if (pulling) return pulling;
    pulling = Promise.all([
      rest('GET', 'profiles', 'select=*'),
      rest('GET', 'classes', 'select=*&order=created_at.asc'),
      rest('GET', 'enrollments', 'select=*&order=joined_at.asc'),
      rest('GET', 'pw_docs', 'select=class_id,key,data'),
      rest('GET', 'projects', 'select=id,owner_id,name,thumb,n_boards,n_parts,n_wires,task_id,created_at,updated_at&order=updated_at.desc'),
      rest('GET', 'wishes', 'select=*&order=created_at.asc'),
      rest('GET', 'wish_votes', 'select=*'),
      rest('GET', 'pw_global', 'select=*')
    ]).then(function (r) {
      var R = { profiles: r[0], classes: r[1], enrollments: r[2], docs: r[3], projects: r[4], wishes: r[5], votes: r[6], glob: r[7] };
      raw.classes = R.classes; raw.enrollments = R.enrollments; raw.profiles = R.profiles;
      var L = build(R);
      if (!L._me) throw Object.assign(new Error('profile_missing'), { status: 401 });
      pulling = null; P.err = null;
      var prev = P.on; P.on = true;
      var ch = applyLocalGuard(L); return ch || !prev;
    }, function (e) { pulling = null; throw e; });
    return pulling;
  };
  function applyLocalGuard(L) { P._applying = true; try { return applyLocal(L); } finally { P._applying = false; } }

  P.loadProject = function (id) {
    if (!sess || !isUuid(id)) return Promise.resolve(null);
    var L = ld('projects', []), p = L.filter(function (x) { return x.id === id; })[0];
    if (!p || (p.data && !p._stale)) return Promise.resolve(p || null);
    return rest('GET', 'projects', 'select=data,updated_at&id=' + eq(id)).then(function (rows) {
      if (!rows || !rows[0]) return p;
      var d = rows[0].data; if (d && !Object.keys(d).length) d = null;
      var L2 = ld('projects', []), q = L2.filter(function (x) { return x.id === id; })[0];
      if (q) { q.data = d; delete q._stale; q.updated = Math.max(q.updated || 0, Date.parse(rows[0].updated_at)); P._applying = true; sv('projects', L2); P._applying = false; var s = clone(L2); snap.projects = s; }
      return q;
    });
  };

  /* ================= 推資料 ================= */
  var MAP = {};
  function me() { return ld('session', null) || {}; }
  function isTeacher() { var m = me(); return m.role === 'teacher'; }
  function isAdminMe() { var a = (ld('accounts', []).filter(function (x) { return x.uuid === P.meUuid; })[0]) || {}; return !!a.admin; }
  function byKey(arr, f) { var o = {}; (arr || []).forEach(function (x) { o[f(x)] = x; }); return o; }

  /* --- accounts --- */
  MAP.accounts = function (nv, old) {
    var o = byKey(old, function (a) { return a.u; }), n = byKey(nv, function (a) { return a.u; }), jobs = [];
    Object.keys(o).forEach(function (u) {
      if (n[u]) return;
      var a = o[u];
      if (a.uuid === P.meUuid) jobs.push(function () { return rpc('deregister_self'); });
      else if (isAdminMe() && a.uuid) jobs.push(function () { return rpc('admin_delete_user', { p_user: a.uuid }); });
    });
    Object.keys(n).forEach(function (u) {
      var a = n[u], b = o[u]; if (!b || !a.uuid || same(strip(a), strip(b))) return;
      function strip(x) { return { name: x.name, on: x.on, pending: x.pending, status: x.status, school: x.school, mustChange: x.mustChange, home: x.home }; }
      var admin = isAdminMe(), self = a.uuid === P.meUuid;
      if (admin) {
        jobs.push(function () {
          var meta = Object.assign({}, (raw.profiles.filter(function (p) { return p.id === a.uuid; })[0] || {}).meta || {}, { status: a.status || undefined, mustChange: a.mustChange || undefined });
          var patch = { display_name: a.name, school: a.school || null, suspended: !a.on && !a.rejected, meta: meta };
          return rest('PATCH', 'profiles', 'id=' + eq(a.uuid), patch, 'return=minimal').then(function () {
            if (b.pending && !a.pending && a.role === 'teacher') return rpc('admin_set_role', { p_user: a.uuid, p_role: 'teacher', p_status: 'approved' });
          });
        });
      } else if (self) {
        jobs.push(function () {
          var meta = Object.assign({}, P.profile && P.profile.meta || {}, { mustChange: a.mustChange ? true : undefined });
          return rest('PATCH', 'profiles', 'id=' + eq(a.uuid), { display_name: a.name, school: a.school || null, meta: meta }, 'return=minimal');
        });
      } else if (isTeacher() && a.role === 'student') {
        jobs.push(function () { return rpc('teacher_update_student', { p_student: a.uuid, p_name: a.name, p_suspended: !a.on, p_status: a.status || null }); });
      }
    });
    return jobs;
  };

  /* --- classes --- */
  MAP.classes = function (nv, old) {
    var o = byKey(old, function (c) { return c.id; }), n = byKey(nv, function (c) { return c.id; }), jobs = [], teacher = isTeacher();
    Object.keys(o).forEach(function (id) {
      if (n[id]) return;
      if (teacher) jobs.push(function () { return rest('DELETE', 'classes', 'id=' + eq(id), null, 'return=minimal'); });
      else jobs.push(function () { return rpc('leave_class', { p_class: id }); });
    });
    Object.keys(n).forEach(function (id) {
      var c = n[id], b = o[id];
      if (!teacher) {
        // 學生只能改自己的入班狀態（退出班級）
        if (b) { var mine = P.meU; if (b.students.some(function (s) { return s.id === mine; }) && !c.students.some(function (s) { return s.id === mine; })) jobs.push(function () { return rpc('leave_class', { p_class: id }); }); }
        return;
      }
      var row = { id: id, teacher_id: P.meUuid, name: c.name, section: c.sec || null, code: String(c.code || '').toUpperCase() || undefined, archived: !!c.arch, meta: { room: c.room || '', color: c.color || '' } };
      if (!b) { jobs.push(function () { return rest('POST', 'classes', null, row, 'return=minimal'); }); }
      else if (!same({ n: c.name, s: c.sec, r: c.room, k: c.color, a: c.arch, c: c.code }, { n: b.name, s: b.sec, r: b.room, k: b.color, a: b.arch, c: b.code })) {
        jobs.push(function () { return rest('PATCH', 'classes', 'id=' + eq(id), { name: row.name, section: row.section, code: row.code, archived: row.archived, meta: row.meta }, 'return=minimal'); });
      }
      // 名冊差異
      var os = byKey(b ? b.students : [], function (s) { return s.id; }), ns = byKey(c.students, function (s) { return s.id; });
      Object.keys(os).forEach(function (u) { if (!ns[u] && uuidByU[u]) jobs.push(function () { return rest('DELETE', 'enrollments', 'class_id=' + eq(id) + '&student_id=' + eq(uuidByU[u]), null, 'return=minimal'); }); });
      Object.keys(ns).forEach(function (u) {
        var s = ns[u], t = os[u];
        if (!uuidByU[u]) return;
        if (!t) jobs.push(function () { return upsert('enrollments', [{ class_id: id, student_id: uuidByU[u], seat: s.seat || null }], 'class_id,student_id'); });
        else if ((t.seat || 0) !== (s.seat || 0)) jobs.push(function () { return rest('PATCH', 'enrollments', 'class_id=' + eq(id) + '&student_id=' + eq(uuidByU[u]), { seat: s.seat || null }, 'return=minimal'); });
      });
    });
    return jobs;
  };

  /* --- 每班文件：tasks / posts --- */
  function classDocJob(cid, key, data) { return function () { return upsert('pw_docs', [{ class_id: cid, key: key, data: data }], 'class_id,key').then(function () { docSnap[cid + '|' + key] = JSON.stringify(data); raw.docs[cid + '|' + key] = data; }); }; }
  function listByClass(arr) { var g = {}; (arr || []).forEach(function (x) { if (isUuid(x.cls)) (g[x.cls] = g[x.cls] || []).push(x); }); return g; }
  function listMap(key) {
    return function (nv, old) {
      if (!isTeacher()) return [];
      var g = listByClass(nv), og = listByClass(old), jobs = [];
      Object.keys(Object.assign({}, g, og)).forEach(function (cid) {
        var a = g[cid] || [], b = og[cid] || [];
        if (!same(a, b)) jobs.push(classDocJob(cid, key, a));
      });
      return jobs;
    };
  }
  MAP.tasks = listMap('tasks');
  MAP.posts = listMap('posts');

  /* --- subs：學生寫自己的 subs:<uid>；老師寫 grades:<uid> --- */
  function taskClass(tid) { var t = (ld('tasks', []).filter(function (x) { return x.id === tid; })[0]); return t ? t.cls : null; }
  var isDefault = function (e) { return !e || (e.st === '未繳交' && (e.score === null || e.score === undefined) && !e.tin && !e.pid); };
  MAP.subs = function (nv, old) {
    var jobs = [], teacher = isTeacher(), myU = P.meU, tasks = byKey(ld('tasks', []), function (t) { return t.id; });
    var touched = {};   // 'cid|uuid' -> true
    Object.keys(nv || {}).forEach(function (tid) {
      Object.keys(nv[tid] || {}).forEach(function (u) {
        var a = nv[tid][u], b = ((old || {})[tid] || {})[u];
        if (same(a, b)) return;
        var t = tasks[tid]; if (!t || !uuidByU[u]) return;
        if (!teacher && u !== myU) return;
        touched[t.cls + '|' + uuidByU[u] + '|' + (teacher ? 'g' : 's')] = { cid: t.cls, uu: uuidByU[u], u: u, g: teacher };
      });
    });
    Object.keys(touched).forEach(function (k) {
      var x = touched[k];
      jobs.push(function () {
        var key = (x.g ? 'grades:' : 'subs:') + x.uu, prev = raw.docs[x.cid + '|' + key] || {}, doc = {};
        Object.keys(tasks).forEach(function (tid) {
          if (tasks[tid].cls !== x.cid) return;
          var e = (nv[tid] || {})[x.u]; if (!e) return;
          var pe = prev[tid] || {}, oe = ((old || {})[tid] || {})[x.u] || TASK_DEFAULT();
          if (x.g) {
            var g = Object.assign({}, pe);
            if (e.score !== oe.score) g.score = e.score;
            if (e.st !== oe.st && ['已批改', '進行中', '未繳交', '已繳交', '待修正'].indexOf(e.st) >= 0) { g.st = e.st; g.ts = Date.now(); }
            if (g.score !== undefined || g.st) doc[tid] = g;
          } else if (!isDefault(e)) {
            var s = { st: e.st, ts: e.st !== oe.st ? Date.now() : (pe.ts || Date.now()) };
            ['tin', 'late', 'pid'].forEach(function (f) { if (e[f] !== undefined && e[f] !== null) s[f] = e[f]; });
            doc[tid] = s;
          }
        });
        if (!Object.keys(doc).length && raw.docs[x.cid + '|' + key] === undefined) return Promise.resolve();
        return classDocJob(x.cid, key, doc)();
      });
    });
    return jobs;
  };

  /* --- pcm：老師與學生的私人留言，每位學生一份 --- */
  MAP.pcm = function (nv, old) {
    var jobs = [], teacher = isTeacher();
    function grp(arr) { var g = {}; (arr || []).forEach(function (c) { var cid = taskClass(c.tid); if (cid && uuidByU[c.sid]) (g[cid + '|' + uuidByU[c.sid]] = g[cid + '|' + uuidByU[c.sid]] || []).push(c); }); return g; }
    var g = grp(nv), og = grp(old);
    Object.keys(Object.assign({}, g, og)).forEach(function (k) {
      if (same(g[k] || [], og[k] || [])) return;
      var p = k.split('|'); if (!teacher && p[1] !== P.meUuid) return;
      jobs.push(classDocJob(p[0], 'pcm:' + p[1], g[k] || []));
    });
    return jobs;
  };

  /* --- projects --- */
  MAP.projects = function (nv, old) {
    var o = byKey(old, function (p) { return p.id; }), n = byKey(nv, function (p) { return p.id; }), jobs = [];
    Object.keys(o).forEach(function (id) { if (!n[id] && isUuid(id) && (o[id].owner === P.meU || isAdminMe())) jobs.push(function () { return rest('DELETE', 'projects', 'id=' + eq(id), null, 'return=minimal'); }); });
    Object.keys(n).forEach(function (id) {
      var p = n[id], b = o[id]; if (p.owner !== P.meU || !isUuid(id)) return;
      if (b && same(Object.assign({}, p, { _stale: 0 }), Object.assign({}, b, { _stale: 0 }))) return;
      if (p._stale && !p.data && b) { if (p.name === b.name) return; jobs.push(function () { return rest('PATCH', 'projects', 'id=' + eq(id), { name: p.name }, 'return=minimal'); }); return; }
      var d = p.data && Object.keys(p.data).length ? p.data : {};
      jobs.push(function () {
        return upsert('projects', [{ id: id, owner_id: P.meUuid, name: p.name || '未命名專案', data: d, thumb: p.thumb || null, n_boards: p.nBoards || 0, n_parts: p.nParts || 0, n_wires: p.nWires || 0, task_id: isUuid(p.task) ? p.task : null, updated_at: new Date(p.updated || Date.now()).toISOString() }], 'id').then(function () { var sy = ld('pwsynced', []); if (sy.indexOf(id) < 0) { sy.push(id); sv('pwsynced', sy); } });
      });
    });
    return jobs;
  };

  /* --- wishes --- */
  MAP.wishes = function (nv, old) {
    var o = byKey(old, function (w) { return w.id; }), n = byKey(nv, function (w) { return w.id; }), jobs = [], admin = isAdminMe(), myU = P.meU;
    Object.keys(o).forEach(function (id) { if (!n[id] && isUuid(id)) jobs.push(function () { return rest('DELETE', 'wishes', 'id=' + eq(id), null, 'return=minimal'); }); });
    Object.keys(n).forEach(function (id) {
      var w = n[id], b = o[id]; if (!isUuid(id)) return;
      if (!b) {
        jobs.push(function () { return rest('POST', 'wishes', null, { id: id, user_id: P.meUuid, name: w.name, note: w.note || '', kind: w.kind === 'board' ? 'board' : 'part', photo: w.photo || null }, 'return=minimal'); });
        if (w.votes.indexOf(myU) >= 0) jobs.push(function () { return upsert('wish_votes', [{ wish_id: id, user_id: P.meUuid }], 'wish_id,user_id'); });
        return;
      }
      if (admin && w.st !== b.st && WISH_ST_R[w.st]) jobs.push(function () { return rest('PATCH', 'wishes', 'id=' + eq(id), { status: WISH_ST_R[w.st] }, 'return=minimal'); });
      var had = b.votes.indexOf(myU) >= 0, has = w.votes.indexOf(myU) >= 0;
      if (has && !had) jobs.push(function () { return upsert('wish_votes', [{ wish_id: id, user_id: P.meUuid }], 'wish_id,user_id'); });
      if (!has && had) jobs.push(function () { return rest('DELETE', 'wish_votes', 'wish_id=' + eq(id) + '&user_id=' + eq(P.meUuid), null, 'return=minimal'); });
    });
    return jobs;
  };

  /* --- 全站設定／公告（管理員） --- */
  function globMap(key) { return function (nv) { if (!isAdminMe()) return []; return [function () { return upsert('pw_global', [{ key: key, data: nv, updated_at: new Date().toISOString() }], 'key'); }]; }; }
  MAP.cfg = globMap('cfg');
  MAP.ann = globMap('ann');

  var ORDER = ['accounts', 'classes', 'tasks', 'posts', 'subs', 'pcm', 'projects', 'wishes', 'cfg', 'ann'];
  function flush() {
    if (flushing) return queue;
    flushing = true;
    queue = queue.then(function () {
      var keys = ORDER.filter(function (k) { return dirty[k]; });
      return keys.reduce(function (p, k) {
        return p.then(function () {
          var nv = ld(k, null), old = snap[k]; delete dirty[k];
          var jobs = []; try { jobs = MAP[k](nv, old) || []; } catch (e) { P.err = e; jobs = []; }
          return jobs.reduce(function (pp, j) { return pp.then(function () { return j(); }); }, Promise.resolve()).then(function () { snap[k] = clone(nv); }, function (e) {
            P.err = e; dirty[k] = 1; if (window.console) console.warn('[PWDB] push ' + k + ' failed', e);
            if (e && e.status === 401) { sess = null; saveSess(); }
            if (typeof P.onError === 'function') P.onError(k, e);
          });
        });
      }, Promise.resolve());
    }).then(function () { flushing = false; if (ORDER.some(function (k) { return dirty[k]; }) && !P.err) schedule(300); }, function () { flushing = false; });
    return queue;
  }
  function schedule(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms); }
  P.flush = function () { clearTimeout(flushTimer); return flush(); };
  P.afterSave = function (k, v) {
    if (!P.on || P._applying || !MAP[k]) return;
    dirty[k] = 1; P.err = null; schedule(k === 'projects' ? 2200 : 350);
  };
  P.pending = function () { return ORDER.some(function (k) { return dirty[k]; }) || flushing; };
  window.addEventListener('beforeunload', function () { if (P.pending()) { P._unloading = true; try { flush(); } catch (e) { /* ignore */ } } });
  window.addEventListener('pagehide', function () { if (P.pending()) { P._unloading = true; try { flush(); } catch (e) { /* ignore */ } } });

  /* ================= 其他伺服器動作 ================= */
  function fn(name, body) { return req('POST', '/functions/v1/' + name, body); }
  P.fn = fn;
  P.classByCode = function (code) { return rpc('class_by_code', { p_code: code }); };
  P.joinClass = function (code, seat) { return rpc('join_class', { p_code: code, p_seat: seat || null }); };
  P.requestTeacher = function (school) { return rpc('request_teacher', { p_school: school || null }); };
  P.touch = function () { return rpc('touch_seen'); };

  /* ================= 啟動／輪詢 ================= */
  P.boot = function () {
    if (!sess) { sv('session', null); P.on = false; return Promise.resolve(); }
    var p = P.pull().then(function () { return P.touch().catch(function () { }); });
    var cur = ld('cur', null);
    return p.then(function () { return cur ? P.loadProject(cur) : null; }).catch(function (e) {
      if (window.console) console.warn('[PWDB] boot', e);
      if (e && (e.status === 401 || e.status === 400 || e.message === 'profile_missing' || e.message === 'no_session')) { sess = null; saveSess(); sv('session', null); P.on = false; }
    });
  };
  function poll() {
    if (!sess || document.hidden || P.pending() || pulling) return;
    P.pull().then(function (ch) { if (ch && window.__inst && window.__inst.setState) { try { window.__inst.setState({ tick: Date.now() }); } catch (e) { /* ignore */ } } }, function () { });
  }
  setInterval(poll, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(poll, 300); });

  P.hashInfo = /^\/login/.test(location.pathname) ? P.ingestHash() : null;
  // 讓頁面等雲端資料到手再畫（最久等 6 秒）
  window.__pwReady = Promise.race([P.boot(), new Promise(function (r) { setTimeout(r, 6000); })]);
})();
