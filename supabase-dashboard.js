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
      .select('id,title,description,location,employment_type,salary_min,salary_max,required_skills,eligible_branches,min_cgpa,max_backlogs,graduation_year,max_backlogs,application_deadline,companies(name)')
      .eq('status', 'published').order('created_at', { ascending: false });
    if (error) throw error;
    jobsCache = data || [];
    const container = document.getElementById('jobContainer');
    if (container) renderJobs(jobsCache);
    const eligible = document.querySelector('.stats > div:nth-child(2) strong');
    if (eligible) eligible.textContent = String(eligibleJobs().length);
    renderOverview();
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
      .select('id,title,instructions,due_at,status,score,jobs(title,companies(name)),assessment_submissions(id,submission_url,submitted_at)')
      .eq('student_user_id', currentUser.id).order('created_at', { ascending: false });
    if (error) throw error;
    window.cnUpcomingAssessments = data || [];
    renderOverview();
    const target = document.getElementById('assessmentContainer');
    if (!target) return;
    target.innerHTML = data?.length ? data.map(a => '<article class="card"><span class="pill">' +
      esc(a.status.toUpperCase()) + '</span><h3>' + esc(a.title) + '</h3><p>' +
      esc(a.jobs?.companies?.name || 'Placement team') + ' · ' + esc(a.jobs?.title || '') +
      '</p><p>' + esc(a.instructions || 'Follow the instructions shared by your recruiter.') +
      '</p>' + (a.score == null ? '' : '<b>Score: ' + esc(a.score) + '</b>') +
      (a.due_at ? '<p>Due: ' + esc(new Date(a.due_at).toLocaleString()) + '</p>' : '') +
      (a.assessment_submissions?.length ? '<p><b>Submitted</b> · ' + esc(new Date(a.assessment_submissions[0].submitted_at).toLocaleString()) + '</p><a href="' + esc(a.assessment_submissions[0].submission_url) + '" target="_blank" rel="noopener">View submitted work</a>' :
        (a.status === 'assigned' || a.status === 'in_progress' ? '<form class="assessment-submit" onsubmit="cnSubmitAssessment(event,\'' + esc(a.id) + '\')"><label>Submission link<input name="submission_url" type="url" placeholder="https://drive.google.com/..." required></label><label>Notes (optional)<textarea name="notes" rows="2" placeholder="Add a short submission note"></textarea></label><button class="btn" type="submit">Submit assessment</button></form>' : '')) +
      '</article>').join('') : '<article class="card"><h3>No assessments assigned</h3><p>Recruiter assessments will appear here.</p></article>';
  }

  window.cnSubmitAssessment = async function(event, assessmentId) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Submitting…'; }
    const { error } = await client.from('assessment_submissions').insert({
      assessment_id: assessmentId,
      student_user_id: currentUser.id,
      submission_url: String(values.get('submission_url') || '').trim(),
      notes: String(values.get('notes') || '').trim() || null
    });
    if (error) {
      if (button) { button.disabled = false; button.textContent = 'Submit assessment'; }
      return toast(error.code === '23505' ? 'This assessment has already been submitted.' : error.message);
    }
    toast('Assessment submitted successfully.');
    await loadAssessments();
  };

  async function loadInterviews() {
    const { data, error } = await client.from('interviews')
      .select('id,round_name,scheduled_at,mode,meeting_url,location,status,applications(jobs(title,companies(name)))')
      .order('scheduled_at', { ascending: true });
    if (error) throw error;
    window.cnUpcomingInterviews = (data || []).filter(i => new Date(i.scheduled_at) >= new Date() && i.status === 'scheduled');
    renderOverview();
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
    window.showNotifications = async function() {
      const panel = document.getElementById('notificationPanel');
      if (!panel) return;
      panel.innerHTML = '<div class="notif-head"><b>Notifications</b><button onclick="document.getElementById(\'notificationPanel\').classList.add(\'hidden\')">×</button></div>' +
        ((data || []).map(n => '<div class="notif"><span>' + esc(n.message) + '</span><small>' + esc(new Date(n.created_at).toLocaleString()) + '</small></div>').join('') || '<div class="notif">No notifications.</div>');
      panel.classList.remove('hidden');
      const unreadIds = (data || []).filter(n => !n.is_read).map(n => n.id);
      if (unreadIds.length) {
        const {error: updateError} = await client.from('notifications').update({is_read:true}).in('id',unreadIds).eq('user_id',currentUser.id);
        if (updateError) { console.error('Could not mark notifications read:',updateError); return; }
        const count = document.getElementById('notificationCount');
        if (count) count.textContent = '0';
        data.forEach(n => { n.is_read = true; });
      }
    };
  }


  function eligibleJobs() {
    const today = new Date().toISOString().slice(0, 10);
    return jobsCache.filter(job => {
      if (job.application_deadline && job.application_deadline < today) return false;
      if (job.eligible_branches?.length && currentProfile.branch &&
          !job.eligible_branches.some(b => String(b).toLowerCase() === String(currentProfile.branch).toLowerCase())) return false;
      if (job.min_cgpa != null && currentProfile.cgpa != null &&
          Number(currentProfile.cgpa) < Number(job.min_cgpa)) return false;
      if (job.graduation_year != null && currentProfile.graduation_year != null &&
          Number(currentProfile.graduation_year) !== Number(job.graduation_year)) return false;
      if (job.max_backlogs != null) {
        if (currentProfile.active_backlogs == null) return false;
        if (Number(currentProfile.active_backlogs) > Number(job.max_backlogs)) return false;
      }
      return true;
    });
  }

  function renderOverview() {
    const list = document.getElementById('recommendedJobs');
    const eligibleCount = document.getElementById('eligibleJobCount');
    const matches = eligibleJobs();
    if (eligibleCount) eligibleCount.textContent = String(matches.length);
    if (list) list.innerHTML = matches.length ? matches.slice(0, 4).map(job =>
      '<article><div class="company">' + esc((companyName(job)[0] || 'C').toUpperCase()) + '</div>' +
      '<div class="job-info"><strong>' + esc(job.title) + '</strong><span>' + esc(companyName(job)) +
      ' · ' + esc(job.location || 'Location not specified') + ' · ' + esc(money(job)) +
      '</span><small>' + esc((job.required_skills || []).join(' · ') || 'Skills not specified') +
      '</small></div><button class="apply" data-job-id="' + esc(job.id) +
      '" onclick="cnSupabaseApply(this.dataset.jobId,this)">Apply</button></article>').join('') :
      '<p>No currently eligible published jobs found. Complete your profile or check back for new opportunities.</p>';
    const timeline = document.getElementById('upcomingTimeline');
    if (timeline) {
      const events = [];
      (window.cnUpcomingInterviews || []).forEach(item => events.push({date:item.scheduled_at,label:'Interview',detail:item.round_name}));
      (window.cnUpcomingAssessments || []).forEach(item => { if(item.due_at) events.push({date:item.due_at,label:'Assessment due',detail:item.title}); });
      events.sort((a,b)=>new Date(a.date)-new Date(b.date));
      timeline.innerHTML = events.length ? events.slice(0,4).map(e =>
        '<div><b>' + esc(new Date(e.date).toLocaleDateString()) + '</b><strong>' + esc(e.label) +
        '</strong><span>' + esc(e.detail) + '</span></div>').join('') :
        '<p>No upcoming interviews or assessment deadlines.</p>';
    }
    const fields = ['full_name','student_id','branch','graduation_year','cgpa','active_backlogs','phone','skills'];
    const completed = fields.filter(key => {
      const value = currentProfile[key];
      return Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && String(value).trim() !== '';
    }).length;
    const pct = Math.round(completed / fields.length * 100);
    const pctEl = document.getElementById('profileCompletion');
    const bar = document.getElementById('profileProgress');
    const hint = document.getElementById('profileHint');
    if (pctEl) pctEl.textContent = pct + '%';
    if (bar) bar.style.width = pct + '%';
    if (hint) hint.textContent = pct === 100 ? 'Profile details complete' : (fields.length - completed) + ' profile details remaining';
    const skillSummary = document.getElementById('overviewSkillSummary');
    if (skillSummary) {
      const listed = currentProfile.skills || [];
      skillSummary.innerHTML = '<div><h2>Profile skill snapshot</h2><p>' + esc(listed.length ? listed.slice(0,8).join(' · ') : 'Add your technical and professional skills in My Profile.') + '</p><small>Skill comparisons are guidance, not a hiring guarantee.</small></div><button class="btn" onclick="switchView(\'skills\')">Review skill gaps</button>';
    }
  }

  window.cnRenderProfile = function() {
    const form = document.getElementById('studentProfileForm');
    if (!form || !currentProfile) return;
    ['full_name','student_id','branch','graduation_year','cgpa','active_backlogs','phone','resume_url'].forEach(key => {
      if (form.elements[key]) form.elements[key].value = currentProfile[key] ?? '';
    });
    if (form.elements.skills) form.elements.skills.value = (currentProfile.skills || []).join(', ');
  };

  async function saveProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const payload = {
      full_name: values.full_name.trim(),
      student_id: values.student_id.trim() || null,
      branch: values.branch.trim() || null,
      graduation_year: values.graduation_year ? Number(values.graduation_year) : null,
      cgpa: values.cgpa ? Number(values.cgpa) : null,
      active_backlogs: values.active_backlogs === '' ? null : Number(values.active_backlogs),
      phone: values.phone.trim() || null,
      resume_url: values.resume_url.trim() || null,
      skills: values.skills.split(',').map(v=>v.trim()).filter(Boolean)
    };
    const message = document.getElementById('profileSaveMessage');
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Saving…'; }
    const {data,error} = await client.from('profiles').update(payload).eq('id',currentUser.id).select('*').single();
    if (button) { button.disabled = false; button.textContent = 'Save profile'; }
    if (error) { if(message) message.textContent = error.message; return toast(error.message); }
    currentProfile = data;
    const name = document.querySelector('.profile strong');
    if (name) name.textContent = data.full_name;
    const branch = document.querySelector('.profile small');
    if (branch) branch.textContent = [data.branch,'Student'].filter(Boolean).join(' · ');
    const avatar = document.querySelector('.profile .avatar');
    if (avatar) avatar.textContent = data.full_name.split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase();
    if (message) message.textContent = 'Profile saved successfully.';
    renderOverview();
    toast('Your student profile has been updated.');
  }

  async function refreshAll() {
    await Promise.all([loadJobs(), loadApplications(), loadAssessments(), loadInterviews(), loadNotifications()]);
  }

  async function init() {
    try {
      const ok = await requireStudentSession();
      if (!ok) return;
      await refreshAll();
      window.cnStudentContext = () => ({ profile: currentProfile, jobs: jobsCache, user: currentUser });
      window.dispatchEvent(new CustomEvent('cn:student-ready'));
      const profileForm = document.getElementById('studentProfileForm');
      if (profileForm) profileForm.addEventListener('submit', saveProfile);
      window.cnRenderProfile();
      renderOverview();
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