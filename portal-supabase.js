/* CareerNexus Supabase portal: recruiter, placement officer and admin */
(function(){
 const db=window.cnSupabase, S={page:'overview'}, $=id=>document.getElementById(id);
 let user,profile,companies=[],jobs=[],apps=[],students=[];
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)};
 const status={applied:'Applied',under_review:'Under review',shortlisted:'Shortlisted',assessment:'Assessment',interview:'Interview',selected:'Selected',rejected:'Rejected',withdrawn:'Withdrawn'};
 async function load(){
  let r=await db.from('companies').select('*').order('created_at',{ascending:false});if(r.error)throw r.error;companies=r.data||[];
  r=await db.from('jobs').select('*,companies(name)').order('created_at',{ascending:false});if(r.error)throw r.error;jobs=r.data||[];
  r=await db.from('applications').select('id,job_id,student_user_id,status,applied_at,jobs(title,company_id,companies(name)),profiles:profiles!applications_student_user_id_fkey(full_name,email,student_id,branch,cgpa)').order('applied_at',{ascending:false});if(r.error)throw r.error;apps=r.data||[];
  if(profile.role!=='recruiter'){r=await db.from('profiles').select('id,full_name,email,student_id,branch,cgpa,skills').eq('role','student').order('full_name');if(r.error)throw r.error;students=r.data||[];}
 }
 const table=(heads,rows)=>'<div class="table-wrap"><table class="table"><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+(rows.join('')||'<tr><td colspan="'+heads.length+'">No records found.</td></tr>')+'</tbody></table></div>';
 const header=(title,desc,action)=>'<div class="page"><div class="page-head"><div><div class="eyebrow">'+profile.role.toUpperCase().replace('_',' ')+'</div><h2>'+title+'</h2><span class="muted">'+desc+'</span></div>'+(action||'')+'</div>';
 const ownCompanies=()=>profile.role==='recruiter'?companies.filter(c=>c.owner_user_id===user.id):companies;
 const ownJobs=()=>profile.role==='recruiter'?jobs.filter(j=>ownCompanies().some(c=>c.id===j.company_id)):jobs;
 function render(){
  const relevant=profile.role==='recruiter'?apps.filter(a=>ownJobs().some(j=>j.id===a.job_id)):apps;
  const counts=[['Companies',ownCompanies().length],['Jobs',ownJobs().length],['Applications',relevant.length],['Students',students.length]];
  let html='';
  if(S.page==='overview')html=header('Overview','Live placement data from Supabase.')+'<div class="cards">'+counts.map(x=>'<div class="card"><small>'+x[0]+'</small><strong>'+x[1]+'</strong><span class="up">Live data</span></div>').join('')+'</div><div class="panel" style="margin-top:18px"><h3>Recent Applications</h3>'+table(['Student','Position','Company','Status'],relevant.slice(0,10).map(a=>'<tr><td>'+esc(a.profiles?.full_name||a.profiles?.email)+'</td><td>'+esc(a.jobs?.title)+'</td><td>'+esc(a.jobs?.companies?.name)+'</td><td>'+esc(status[a.status]||a.status)+'</td></tr>'))+'</div></div>';
  if(S.page==='companies')html=header('Company Management','Review partner companies and verification status.',profile.role==='recruiter'?'<button class="btn primary" onclick="cnCompanyForm()">+ Register Company</button>':'')+'<div class="panel">'+table(['Company','Industry','Verification','Actions'],companies.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.industry)+'</td><td>'+esc(c.verification_status)+'</td><td>'+(profile.role==='admin'?'<button class="btn primary mini" onclick="cnVerify(\''+c.id+'\',\'approved\')">Approve</button> <button class="btn secondary mini" onclick="cnVerify(\''+c.id+'\',\'rejected\')">Reject</button>':'—')+'</td></tr>'))+'</div></div>';
  if(S.page==='jobs'||S.page==='drives'){const visibleJobs=profile.role==='recruiter'?ownJobs():jobs;const shownJobs=S.page==='drives'?visibleJobs.filter(j=>j.status==='published'&&(!j.application_deadline||j.application_deadline>=new Date().toISOString().slice(0,10))):visibleJobs;const canPost=profile.role==='recruiter'||profile.role==='placement_officer'||profile.role==='admin';html=header(S.page==='drives'?'Active Placement Drives':'Job Posts',S.page==='drives'?'Published opportunities with an open application window.':'Create, publish and manage job opportunities.',canPost?'<button class="btn primary" onclick="cnJobForm()">+ '+(S.page==='drives'?'Create Placement Drive':'Post Job')+'</button>':'')+'<div class="panel">'+table(['Role','Company','Location','Status','Deadline','Action'],shownJobs.map(j=>'<tr><td>'+esc(j.title)+'</td><td>'+esc(j.companies?.name)+'</td><td>'+esc(j.location)+'</td><td>'+esc(j.status)+'</td><td>'+esc(j.application_deadline||'Not set')+'</td><td>'+((profile.role==='recruiter'&&companies.some(c=>c.id===j.company_id&&c.owner_user_id===user.id))||['placement_officer','admin'].includes(profile.role)?'<button class="btn secondary mini" onclick="cnJobStatus(\''+j.id+'\',\''+(j.status==='published'?'closed':'published')+'\')">'+(j.status==='published'?'Close':'Publish')+'</button>':'—')+'</td></tr>'))+'</div></div>';}
  if(S.page==='applicants')html=header('Applicant Review','Review applications and update candidate status.','<button class="btn secondary" onclick="cnExportApplicants()">↓ Export CSV</button>')+'<div class="panel">'+table(['Student','Branch','CGPA','Position','Status','Update'],relevant.map(a=>'<tr><td>'+esc(a.profiles?.full_name||a.profiles?.email)+'</td><td>'+esc(a.profiles?.branch)+'</td><td>'+esc(a.profiles?.cgpa)+'</td><td>'+esc(a.jobs?.title)+'</td><td>'+esc(status[a.status]||a.status)+'</td><td><select onchange="cnStatus(\''+a.id+'\',this.value)"><option value="">Select</option>'+Object.keys(status).filter(k=>k!=='withdrawn').map(k=>'<option value="'+k+'">'+status[k]+'</option>').join('')+'</select><button class="btn secondary mini" onclick="cnAssignAssessment(\''+a.id+'\')">Assessment</button><button class="btn secondary mini" onclick="cnScheduleInterview(\''+a.id+'\')">Interview</button></td></tr>'))+'</div></div>';
  if(S.page==='students')html=header('Student Directory','View registered students and their academic profiles.')+'<div class="panel">'+table(['Student','Student ID','Branch','CGPA','Email','Skills'],students.map(s=>'<tr><td><b>'+esc(s.full_name)+'</b></td><td>'+esc(s.student_id||'—')+'</td><td>'+esc(s.branch||'—')+'</td><td>'+esc(s.cgpa??'—')+'</td><td>'+esc(s.email||'—')+'</td><td>'+esc(Array.isArray(s.skills)?s.skills.join(', '):s.skills||'—')+'</td></tr>'))+'</div></div>';
  if(S.page==='analytics')html=header('Placement Analytics','Application pipeline totals.')+'<div class="cards">'+counts.map(x=>'<div class="card"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join('')+'</div><div class="panel" style="margin-top:18px">'+table(['Stage','Count'],Object.keys(status).map(k=>'<tr><td>'+status[k]+'</td><td>'+relevant.filter(a=>a.status===k).length+'</td></tr>'))+'</div></div>';
  $('content').innerHTML=html;$('pageTitle').textContent=S.page[0].toUpperCase()+S.page.slice(1);
  const studentNav=document.querySelector('[data-page="students"]');if(studentNav)studentNav.style.display=profile.role==='recruiter'?'none':'';
  document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===S.page));
  $('roleLabel').textContent=({placement_officer:'Placement Officer Workspace',admin:'Super Admin Control Center',recruiter:'Recruiter Workspace'})[profile.role]||'CareerNexus Workspace';
 }
 window.cnCompanyForm=function(){
  $('modal').innerHTML='<div class="modalbox"><h3>Register Company</h3><form class="form" id="companyForm"><label>Company name<input name="name" required></label><label>Industry<input name="industry"></label><label class="full">Website<input name="website" type="url"></label><label class="full">Description<textarea name="description"></textarea></label><button class="btn primary full">Submit for approval</button></form><button class="close" onclick="cnClose()">×</button></div>';$('modal').classList.remove('hidden');
  $('companyForm').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target);let {error}=await db.from('companies').insert({owner_user_id:user.id,name:f.get('name'),industry:f.get('industry'),website:f.get('website'),description:f.get('description')});if(error)return say(error.message);cnClose();say('Company submitted');await refresh()};
 };
 window.cnJobForm=function(){
  let approved=companies.filter(c=>c.verification_status==='approved'&&(profile.role!=='recruiter'||c.owner_user_id===user.id));if(!approved.length)return say(profile.role==='recruiter'?'Your company must be approved before posting jobs.':'No approved company is available. Ask an administrator to approve a company first.');
  $('modal').innerHTML='<div class="modalbox"><h3>Post a Job</h3><form class="form" id="jobForm"><label class="full">Company<select name="company_id">'+approved.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select></label><label>Job title<input name="title" required></label><label>Location<input name="location" value="Bengaluru"></label><label>Type<select name="employment_type"><option>Full-time</option><option>Internship</option><option>Part-time</option></select></label><label>Minimum salary INR/year<input name="salary_min" type="number"></label><label>Maximum salary INR/year<input name="salary_max" type="number"></label><label>Minimum CGPA<input name="min_cgpa" type="number" step=".1"></label><label>Max backlogs<input name="max_backlogs" type="number" value="0"></label><label>Graduation year<input name="graduation_year" type="number"></label><label>Deadline<input name="application_deadline" type="date"></label><label class="full">Required skills, comma separated<input name="required_skills"></label><label class="full">Description<textarea name="description"></textarea></label><button class="btn primary full">Publish job</button></form><button class="close" onclick="cnClose()">×</button></div>';$('modal').classList.remove('hidden');
  $('jobForm').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target),v=Object.fromEntries(f.entries());['salary_min','salary_max','min_cgpa','max_backlogs','graduation_year'].forEach(k=>v[k]=v[k]?Number(v[k]):null);v.required_skills=(v.required_skills||'').split(',').map(x=>x.trim()).filter(Boolean);v.status='published';Object.keys(v).forEach(k=>{if(v[k]==='')v[k]=null});let {error}=await db.from('jobs').insert(v);if(error)return say(error.message);cnClose();say('Job published');await refresh()};
 };
 window.cnClose=()=> $('modal').classList.add('hidden');
 window.cnVerify=async(id,status)=>{let {error}=await db.from('companies').update({verification_status:status}).eq('id',id);if(error)return say(error.message);say('Company '+status);await refresh()};
 window.cnJobStatus=async(id,status)=>{let {error}=await db.from('jobs').update({status}).eq('id',id);if(error)return say(error.message);say(status==='published'?'Opportunity published':'Opportunity closed');await refresh()};
 window.cnAssignAssessment=async(id)=>{
  const a=apps.find(x=>x.id===id);if(!a)return;
  const title=prompt('Assessment title:','Technical Assessment');if(!title)return;
  const instructions=prompt('Instructions (optional):','Complete the assessment and submit your result.');
  const due=prompt('Due date and time (optional, YYYY-MM-DDTHH:MM):','');
  const {error}=await db.from('assessments').insert({job_id:a.job_id,student_user_id:a.student_user_id,title,instructions:instructions||null,due_at:due?new Date(due).toISOString():null});
  if(error)return say(error.message);say('Assessment assigned; student notified.');
 };
 window.cnScheduleInterview=async(id)=>{
  const round=prompt('Interview round:','Technical Round');if(!round)return;
  const defaultDate=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const date=prompt('Date (YYYY-MM-DD):',defaultDate);if(!date)return;
  const time=prompt('Time (24-hour HH:MM):','10:00');if(!time)return;
  const scheduledAt=new Date(date+'T'+time+':00');
  if(Number.isNaN(scheduledAt.getTime())||scheduledAt.getTime()<=Date.now())return say('Choose a valid future interview date and time.');
  const mode=prompt('Type online or in_person:','online')||'online';
  if(!['online','in_person'].includes(mode))return say('Choose online or in_person.');
  const meeting=prompt('Meeting URL (optional):','');
  if(meeting){try{const u=new URL(meeting);if(!['https:','http:'].includes(u.protocol))throw new Error();}catch{return say('Enter a valid meeting URL.');}}
  const {error}=await db.from('interviews').insert({application_id:id,round_name:round,scheduled_at:scheduledAt.toISOString(),mode,meeting_url:meeting||null});
  if(error)return say(error.message);say('Interview scheduled; student notified.');
 };
 window.cnExportApplicants=function(){const rows=[['Student','Email','Student ID','Branch','CGPA','Position','Company','Status'],...apps.map(a=>[a.profiles?.full_name||'',a.profiles?.email||'',a.profiles?.student_id||'',a.profiles?.branch||'',a.profiles?.cgpa??'',a.jobs?.title||'',a.jobs?.companies?.name||'',status[a.status]||a.status])];const csv=rows.map(row=>row.map(v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"').join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='careernexus-applicants.csv';a.click();URL.revokeObjectURL(url)};
 window.cnStatus=async(id,status)=>{if(!status)return;let {error}=await db.from('applications').update({status}).eq('id',id);if(error)return say(error.message);say('Application updated');await refresh()};
 async function refresh(){try{await load();render()}catch(e){say(e.message)}}
 window.showLiveNotifications=async function(){
  const {data,error}=await db.from('notifications').select('id,message,is_read,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(15);
  if(error)return say(error.message);
  const body=(data||[]).map(n=>'<div class="check"><span>'+esc(n.message)+'</span><small>'+new Date(n.created_at).toLocaleString()+(n.is_read?'':' · New')+'</small></div>').join('')||'<p class="muted">No notifications yet.</p>';
  const unread=(data||[]).filter(n=>!n.is_read).map(n=>n.id);if(unread.length){const upd=await db.from('notifications').update({is_read:true}).in('id',unread).eq('user_id',user.id);if(upd.error)return say(upd.error.message);}
  const badge=$('liveNotificationCount');if(badge)badge.textContent='0';
  $('modal').innerHTML='<div class="modalbox"><div class="modalbox-head"><h3>Notifications</h3><button class="close" onclick="cnClose()">×</button></div>'+body+'</div>';$('modal').classList.remove('hidden');
 };
 async function init(){
  if(!db)throw Error('Supabase client did not load.');
  let s=await db.auth.getSession();if(!s.data.session){location.replace('index.html');return}user=s.data.session.user;
  let p=await db.from('profiles').select('*').eq('id',user.id).single();if(p.error)throw p.error;profile=p.data;
  if(!['recruiter','placement_officer','admin'].includes(profile.role)){location.replace('dashboard.html');return}
  $('userName').textContent=profile.full_name||user.email;$('userAvatar').textContent=(profile.full_name||user.email).slice(0,2).toUpperCase();
  document.querySelector('.role-tabs').innerHTML='<span class="muted">'+profile.role.replace('_',' ')+'</span>';
  await load();
  const unreadResult=await db.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('is_read',false);
  if(!unreadResult.error&&$('liveNotificationCount'))$('liveNotificationCount').textContent=String(unreadResult.count||0);
  document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{S.page=b.dataset.page;render()});
  document.querySelector('.head-actions').insertAdjacentHTML('beforeend','<button class="btn secondary" id="cnLogout">Sign out</button>');
  $('cnLogout').onclick=async()=>{await db.auth.signOut();location.replace('index.html')};
  render();
  db.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT')location.replace('index.html')});
 }
 init().catch(e=>{console.error(e);say(e.message||'Portal error')});
})();