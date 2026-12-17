/* CareerNexus student dashboard — Supabase data layer */
(() => {
  const client = window.cnSupabase;
  let currentUser = null;
  let currentProfile = null;
  let jobsCache = [];

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money = job => {
    if (job.salary_min == null && job.salary_max == null) return 'Package not disclosed';
    const min = job.salary_min == null ? '' : '₹' + Number(job.salary_min).toLocaleString('en-IN');
    const max = job.salary_max == null ? '' : '₹' + Number(job.salary_max).toLocaleString('en-IN');
    return min && max ? min + ' – ' + max : (min || max);
  };
  const companyName = job => job.companies?.name || 'Company';
  const toast = msg => window.showToast ? showToast(msg) : alert(msg);

  async function requireStudentSession() {
    if (!client) throw new Error('Supabase client did not load. Please refresh the page.');
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    if (!session) { location.replace('index.html'); return false; }
    currentUser = session.user;
    const { data: profile, error: profileError } = await client
      .from('profiles').select('*').eq('id', currentUser.id).single();
    if (profileError || !profile) throw new Error('Student profile could not be loaded. Check the Supabase signup trigger and profiles table.');
    if (profile.role !== 'student') {
      await client.auth.signOut();
      location.replace('index.html');
      return false;
    }
    currentProfile = profile;
    const displayName = profile.full_name || currentUser.email || 'Student';
    document.querySelectorAll('.profile strong').forEach(el => el.textContent = displayName);
    document.querySelectorAll('.profile small').forEach(el => el.textContent = [profile.branch, 'Student'].filter(Boolean).join(' · '));
    const heading = document.getElementById('pageTitle');
    if (heading) heading.textContent = 'Welcome, ' + displayName.split(' ')[0] + ' 👋';
    const avatar = document.querySelector('.profile .avatar');
    if (avatar) avatar.textContent = displayName.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
    return true;
  }

  async function loadJobs() {
    const { data, error } = await client.from('jobs')
      .select('id,title,description,location,employment_type,salary_min,salary_max,required_skills,eligible_branches,min_cgpa,max_backlogs,graduation_year,application_deadline,companies(name)')
      .eq('status', 'published').order('created_at', { ascending: false });
    if (error) throw error;
    jobsCache = data || [];
    const container = document.getElementById('jobContainer');
    if (container) renderJobs(jobsCache);
    const eligible = document.querySelector('.stats > div:nth-child(2) strong');
    if (eligible) eligible.textContent = String(jobsCache.length);
  }

  window.renderJobs = function(list) {
    const container = document.getElementById('jobContainer');
    if (!container) return;
    const rows = list || jobsCache;
    container.innerHTML = rows.length ? rows.map(job => {
      const skills = (job.required_skills || []).join(' · ');
      return '<article class="job-card"><span class="badge blue">' + esc(job.employment_type || 'Opportunity') + '</span>' +
        '<h3>' + esc(companyName(job)) + ' · ' + esc(job.title) + '</h3>' +
        '<p>📍 ' + esc(job.location || 'Location not specified') + ' · 💰 ' + esc(money(job)) + '</p>' +
        '<small>' + esc(skills || 'Skills not specified') + '</small><br><br>' +
        '<button class="btn" data-job-id="' + esc(job.id) + '" onclick="cnSupabaseApply(this.dataset.jobId,this)">Apply now</button></article>';
    }).join('') : '<article class="card"><h3>No published opportunities yet</h3><p>New verified company jobs will appear here.</p></article>';
  };

  window.filterJobs = function(query) {
    const q = String(query || '').toLowerCase();
    renderJobs(jobsCache.filter(job =>
      [job.title, companyName(job), job.location, ...(job.required_skills || [])]
        .join(' ').toLowerCase().includes(q)));
  };

  window.cnSupabaseApply = async function(jobId, button) {
    if (!currentUser) return toast('Please sign in again.');
    if (button) { button.disabled = true; button.textContent = 'Applying...'; }
    const { error } = await client.from('applications').insert({
      job_id: jobId, student_user_id: currentUser.id
    });
    if (error) {
      if (button) { button.disabled = false; button.textContent = 'Apply now'; }
      return toast(error.code === '23505' ? 'You have already applied for this job.' : error.message);
    }
    toast('Application submitted successfully.');
    await loadApplications();
  };

  async function loadApplications() {
    const { data, error } = await client.from('applications')
      .select('id,status,applied_at,jobs(title,companies(name))')
      .eq('student_user_id', currentUser.id).order('applied_at', { ascending: false });
    if (error) throw error;
    const rows = data || [];
    const count = document.getElementById('applicationCount');
    const nav = document.getElementById('appNavCount');
    if (count) count.textContent = rows.length;
    if (nav) nav.textContent = rows.length;
    const table = document.getElementById('applicationTable');
    if (table) table.innerHTML = '<div class="row th"><span>Company</span><span>Role</span><span>Applied</span><span>Status</span></div>' +
      (rows.length ? rows.map(a => '<div class="row"><span>' + esc(a.jobs?.companies?.name || 'Company') +
      '</span><span>' + esc(a.jobs?.title || 'Position') + '</span><span>' +
      esc(new Date(a.applied_at).toLocaleDateString()) + '</span><b class="badge blue">' +
      esc(a.status.replace('_',' ')) + '</b></div>').join('') : '<div class="row"><span>No applications yet.</span></div>');
  }

  async function loadAssessments() {
    const { data, error } = await client.from('assessments')
      .select('id,title,instructions,due_at,status,score,jobs(title,companies(name))')
      .eq('student_user_id', currentUser.id).order('created_at', { ascending: false });
    if (error) throw error;
    const target = document.getElementById('assessmentContainer');
    if (!target) return;
    target.innerHTML = data?.length ? data.map(a => '<article class="card"><span class="pill">' +
      esc(a.status.toUpperCase()) + '</span><h3>' + esc(a.title) + '</h3><p>' +
      esc(a.jobs?.companies?.name || 'Placement team') + ' · ' + esc(a.jobs?.title || '') +
      '</p><p>' + esc(a.instructions || 'Follow the instructions shared by your recruiter.') +
      '</p>' + (a.score == null ? '' : '<b>Score: ' + esc(a.score) + '</b>') +
      (a.due_at ? '<p>Due: ' + esc(new Date(a.due_at).toLocaleString()) + '</p>' : '') +
      '</article>').join('') : '<article class="card"><h3>No assessments assigned</h3><p>Recruiter assessments will appear here.</p></article>';
  }

  async function loadInterviews() {
    const { data, error } = await client.from('interviews')
      .select('id,round_name,scheduled_at,mode,meeting_url,location,status,applications(jobs(title,companies(name)))')
      .order('scheduled_at', { ascending: true });
    if (error) throw error;
    const target = document.getElementById('interviewContainer');
    if (!target) return;
    const rows = data || [];
    target.innerHTML = rows.length ? rows.map(i => '<div class="card interview"><div class="date"><b>' +
      esc(new Date(i.scheduled_at).getDate()) + '</b><small>' +
      esc(new Date(i.scheduled_at).toLocaleString('en', {month:'short'}).toUpperCase()) +
      '</small></div><div><h3>' + esc(i.applications?.jobs?.companies?.name || 'Company') +
      ' · ' + esc(i.round_name) + '</h3><p>' +
      esc(i.applications?.jobs?.title || '') + ' · ' +
      esc(new Date(i.scheduled_at).toLocaleString()) + ' · ' + esc(i.mode) +
      '</p>' + (i.meeting_url ? '<a href="' + esc(i.meeting_url) + '" target="_blank" rel="noopener">Join meeting</a>' : '') +
      '</div></div>').join('') : '<div class="card"><h3>No interviews scheduled</h3><p>Your interview schedule will appear here.</p></div>';
  }

  async function loadNotifications() {
    const { data, error } = await client.from('notifications')
      .select('id,message,is_read,created_at').eq('user_id', currentUser.id)
      .order('created_at', { ascending: false }).limit(20);
    if (error) throw error;
    const unread = (data || []).filter(n => !n.is_read).length;
    const count = document.getElementById('notificationCount');
    if (count) count.textContent = unread;
    window.showNotifications = function() {
      const panel = document.getElementById('notificationPanel');
      if (!panel) return;
      panel.innerHTML = '<div class="notif-head"><b>Notifications</b><button onclick="document.getElementById(\'notificationPanel\').classList.add(\'hidden\')">×</button></div>' +
        ((data || []).map(n => '<div class="notif"><span>' + esc(n.message) + '</span></div>').join('') || '<div class="notif">No notifications.</div>');
      panel.classList.remove('hidden');
    };
  }

  async function refreshAll() {
    await Promise.all([loadJobs(), loadApplications(), loadAssessments(), loadInterviews(), loadNotifications()]);
  }

  async function init() {
    try {
      const ok = await requireStudentSession();
      if (!ok) return;
      await refreshAll();
      client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') location.replace('index.html');
      });
    } catch (error) {
      console.error('CareerNexus dashboard:', error);
      toast(error.message || 'Could not load dashboard data.');
    }
  }

  window.cnSupabaseSignOut = async function() {
    const { error } = await client.auth.signOut();
    if (error) toast(error.message);
    else location.replace('index.html');
  };

  init();
})();