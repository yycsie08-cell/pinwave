/* PINWAVE × Supabase 資料層（部署到真正網站後使用，設計畫布裡不會載入）
 *
 * 用法：
 *   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *   <script src="pinwave-supabase.js"></script>
 *   const PW = PINWAVE.init('https://rhfhuqahdblidybpdatd.supabase.co', 'sb_publishable_…');
 *   await PW.signIn(email, password);
 *
 * 所有權限由資料庫的 RLS 規則和 SECURITY DEFINER 函式把關（學生只看得到自己的班級／作業，
 * 老師只管自己的班，admin 才能改角色），這裡只是把呼叫包好。publishable key 可以公開放在網頁裡。
 * 絕對不要把 service_role / secret key 放進任何前端檔案。
 */
(function (root) {
  function init(url, key, opts) {
    if (!root.supabase) throw new Error('請先載入 @supabase/supabase-js');
    const sb = root.supabase.createClient(url, key, Object.assign({ auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }, opts || {}));
    const ok = (r) => { if (r.error) throw r.error; return r.data; };
    const me = async () => { const { data } = await sb.auth.getUser(); return data && data.user; };

    const PW = {
      sb,
      /* ---------- 帳號 ---------- */
      signUp: async (email, password, meta) => ok(await sb.auth.signUp({ email, password, options: { data: meta || {}, emailRedirectTo: location.origin } })),
      signIn: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })),
      signInGoogle: async () => ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })),
      forgotPassword: async (email) => ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' })),
      setPassword: async (password) => ok(await sb.auth.updateUser({ password })),
      signOut: async () => ok(await sb.auth.signOut()),
      onAuth: (fn) => sb.auth.onAuthStateChange((ev, session) => fn(ev, session)),
      profile: async () => { const u = await me(); if (!u) return null; return ok(await sb.from('profiles').select('*').eq('id', u.id).single()); },
      updateProfile: async (patch) => { const u = await me(); return ok(await sb.from('profiles').update(patch).eq('id', u.id).select().single()); },
      touch: async () => ok(await sb.rpc('touch_seen')),
      /* 學生自行註銷（刪帳號）；前端要先做二次確認 */
      deregister: async () => ok(await sb.rpc('deregister_self')),

      /* ---------- 班級 ---------- */
      myClasses: async () => ok(await sb.from('classes').select('*').order('created_at', { ascending: false })),
      createClass: async (name, section) => { const u = await me(); return ok(await sb.from('classes').insert({ teacher_id: u.id, name, section: section || null }).select().single()); },
      joinClass: async (code) => ok(await sb.rpc('join_class', { p_code: code })),
      leaveClass: async (classId) => ok(await sb.rpc('leave_class', { p_class: classId })),
      archiveClass: async (id, archived) => ok(await sb.from('classes').update({ archived }).eq('id', id)),
      /* 老師看全班學生狀態：最後上線、專案數、已繳／已退回／未繳 */
      classOverview: async (classId) => ok(await sb.rpc('class_overview', { p_class: classId })),
      roster: async (classId) => ok(await sb.from('enrollments').select('student_id, joined_at, profiles(display_name, student_no, seat_no, email, last_seen)').eq('class_id', classId)),

      /* ---------- 公告／主題／作業（像 Google Classroom） ---------- */
      announcements: async (classId) => ok(await sb.from('announcements').select('*').eq('class_id', classId).order('pinned', { ascending: false }).order('created_at', { ascending: false })),
      postAnnouncement: async (classId, title, body, pinned) => { const u = await me(); return ok(await sb.from('announcements').insert({ class_id: classId, author_id: u.id, title, body, pinned: !!pinned }).select().single()); },
      topics: async (classId) => ok(await sb.from('topics').select('*').eq('class_id', classId).order('position')),
      addTopic: async (classId, name) => ok(await sb.from('topics').insert({ class_id: classId, name }).select().single()),
      assignments: async (classId) => ok(await sb.from('assignments').select('*').eq('class_id', classId).order('created_at', { ascending: false })),
      /* state: 'draft' | 'scheduled'（要給 publish_at）| 'published' */
      saveAssignment: async (a) => ok(await (a.id ? sb.from('assignments').update(a).eq('id', a.id) : sb.from('assignments').insert(a)).select().single()),
      deleteAssignment: async (id) => ok(await sb.from('assignments').delete().eq('id', id)),

      /* ---------- 繳交與批改 ---------- */
      mySubmissions: async () => { const u = await me(); return ok(await sb.from('submissions').select('*, assignments(title, due_at, points, class_id)').eq('student_id', u.id)); },
      submissionsOf: async (assignmentId) => ok(await sb.from('submissions').select('*, profiles(display_name, student_no, seat_no)').eq('assignment_id', assignmentId)),
      turnIn: async (assignmentId, projectId, answer) => { const u = await me(); return ok(await sb.from('submissions').upsert({ assignment_id: assignmentId, student_id: u.id, state: 'turned_in', project_id: projectId || null, answer: answer || null, turned_in_at: new Date().toISOString() }, { onConflict: 'assignment_id,student_id' }).select().single()); },
      grade: async (submissionId, grade, giveBack) => ok(await sb.from('submissions').update({ grade, state: giveBack ? 'returned' : 'turned_in', returned_at: giveBack ? new Date().toISOString() : null }).eq('id', submissionId)),
      privateComments: async (submissionId) => ok(await sb.from('private_comments').select('*').eq('submission_id', submissionId).order('created_at')),
      addPrivateComment: async (submissionId, body) => { const u = await me(); return ok(await sb.from('private_comments').insert({ submission_id: submissionId, author_id: u.id, body }).select().single()); },
      classComments: async (type, targetId) => ok(await sb.from('class_comments').select('*').eq('target_type', type).eq('target_id', targetId).order('created_at')),
      addClassComment: async (type, targetId, body) => { const u = await me(); return ok(await sb.from('class_comments').insert({ target_type: type, target_id: targetId, author_id: u.id, body }).select().single()); },

      /* ---------- 專案（接線＋程式整包放 data） ---------- */
      projects: async () => ok(await sb.from('projects').select('id,name,thumb,updated_at,n_boards,n_parts,n_wires,task_id').order('updated_at', { ascending: false })),
      loadProject: async (id) => ok(await sb.from('projects').select('*').eq('id', id).single()),
      saveProject: async (p) => { const u = await me(); const row = { owner_id: u.id, name: p.name, data: p.data, thumb: p.thumb || null, task_id: p.task_id || null, n_boards: p.n_boards || 0, n_parts: p.n_parts || 0, n_wires: p.n_wires || 0, updated_at: new Date().toISOString() }; if (p.id) row.id = p.id; return ok(await sb.from('projects').upsert(row).select().single()); },
      deleteProject: async (id) => ok(await sb.from('projects').delete().eq('id', id)),

      /* ---------- 許願 ---------- */
      wishes: async () => ok(await sb.from('wishes').select('*, wish_votes(count)').order('created_at', { ascending: false })),
      addWish: async (name, note, photoDataUrl, kind) => { const u = await me(); return ok(await sb.from('wishes').insert({ user_id: u.id, name, note: note || '', photo: photoDataUrl || null, kind: kind || 'part' }).select().single()); },
      voteWish: async (wishId) => { const u = await me(); return ok(await sb.from('wish_votes').upsert({ wish_id: wishId, user_id: u.id })); },
      unvoteWish: async (wishId) => { const u = await me(); return ok(await sb.from('wish_votes').delete().eq('wish_id', wishId).eq('user_id', u.id)); },

      /* ---------- 管理員（只有 role = admin 才會成功） ---------- */
      adminStats: async () => ok(await sb.rpc('admin_stats')),
      adminUsers: async () => ok(await sb.from('profiles').select('*').order('created_at', { ascending: false })),
      adminSetRole: async (userId, role, status) => ok(await sb.rpc('admin_set_role', { p_user: userId, p_role: role, p_status: status })),
      adminDeleteUser: async (userId) => ok(await sb.rpc('admin_delete_user', { p_user: userId })),
      adminAudit: async () => ok(await sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200)),
    };
    return PW;
  }
  root.PINWAVE = { init };
})(typeof window !== 'undefined' ? window : globalThis);
