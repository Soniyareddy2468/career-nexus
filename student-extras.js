/* CareerNexus student feature completion: live profile-driven resume, skill analysis and career assistant. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const context = () => window.cnStudentContext ? window.cnStudentContext() : {};
  const roles = {
    'AI / ML Engineer':['Python','Machine Learning','Deep Learning','SQL','Statistics','TensorFlow','PyTorch','Git'],
    'GenAI Engineer':['Python','LLM','Prompt Engineering','RAG','Vector Databases','APIs','Git','SQL'],
    'Data Analyst':['SQL','Python','Excel','Power BI','Statistics','Data Visualization','Communication'],
    'Software Engineer':['DSA','Java','Python','OOP','SQL','REST APIs','Git','Testing'],
    'Frontend Developer':['HTML','CSS','JavaScript','React','Responsive Design','Git','REST APIs'],
    'Cloud / DevOps Engineer':['Linux','Networking','Git','Docker','CI/CD','Cloud','Scripting']
  };
  const hasSkill = (skills, target) => {
    const normalized = skills.map(x => String(x).toLowerCase().replace(/[^a-z0-9+#]/g,''));
    const t = target.toLowerCase().replace(/[^a-z0-9+#]/g,'');
    const aliases = {'dsa':['datastructuresandalgorithms','datastructures','algorithms'],'llm':['largelanguagemodels'],'apis':['restapis','api'],'powerbi':['powerbi','powerbi'],'machinelearning':['ml'],'javascript':['js']};
    return normalized.some(x => x === t || x.includes(t) || (aliases[t]||[]).some(a=>x.includes(a)));
  };
  function buildResume() {
    const section=document.getElementById('resume'); if(!section)return;
    const p=context().profile||{};
    section.innerHTML='<div class="page-head"><div><h2>Resume Builder</h2><p>Build a resume using your saved CareerNexus profile. Preview and print it as PDF.</p></div></div>'+
      '<div class="card" style="max-width:900px"><div class="profile-form">'+
      '<label>Professional headline<input id="resumeHeadline" value="Engineering Student | AI & Software"></label>'+
      '<label>Location<input id="resumeLocation" value="Bengaluru, India"></label>'+
      '<label class="full">Professional summary<textarea id="resumeSummary" rows="4">Engineering student interested in AI, machine learning and software development. Eager to apply technical skills to practical projects.</textarea></label>'+
      '<label class="full">Projects (one per line)<textarea id="resumeProjects" rows="4" placeholder="Project name — technologies — outcome"></textarea></label>'+
      '<label class="full">Certifications (one per line)<textarea id="resumeCerts" rows="3" placeholder="Certification name"></textarea></label>'+
      '<label class="full">Additional skills<input id="resumeSkills" placeholder="Python, SQL, Java"></label>'+
      '<div class="full" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="resumePreview" type="button">Preview / Save as PDF</button><button class="btn" id="resumeReset" type="button" style="background:#667085">Reload profile</button></div></div></div>';
    const skills=p.skills||[];
    document.getElementById('resumeSkills').value=skills.join(', ');
    document.getElementById('resumeHeadline').value=(p.branch||'Engineering')+' Student | '+(skills.slice(0,3).join(' | ')||'Aspiring Professional');
    document.getElementById('resumeLocation').value=p.phone?'India · '+p.phone:'India';
    document.getElementById('resumeReset').onclick=()=>{buildResume()};
    document.getElementById('resumePreview').onclick=()=>{
      const name=p.full_name||'Student', email=p.email||'', phone=p.phone||'';
      const lines=id=>document.getElementById(id).value.split('\n').map(x=>x.trim()).filter(Boolean);
      const projects=lines('resumeProjects'), certs=lines('resumeCerts'), skillsNow=document.getElementById('resumeSkills').value.split(',').map(x=>x.trim()).filter(Boolean);
      const sectionHtml=(title,items)=>items.length?'<h2>'+title+'</h2><ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
      const doc='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(name)+' - Resume</title><style>body{font:14px Arial,sans-serif;color:#172033;max-width:800px;margin:40px auto;line-height:1.55}h1{margin:0;color:#172554}h2{font-size:16px;border-bottom:1px solid #cbd5e1;padding-bottom:5px;margin-top:24px}.muted{color:#475569}.skills{line-height:1.9}@media print{body{margin:15mm}.no-print{display:none}}</style></head><body><div class="no-print" style="margin-bottom:20px"><button onclick="window.print()">Print / Save as PDF</button></div><h1>'+esc(name)+'</h1><p class="muted">'+esc(document.getElementById('resumeHeadline').value)+'<br>'+esc(email)+' · '+esc(phone)+' · '+esc(document.getElementById('resumeLocation').value)+'</p><h2>Professional Summary</h2><p>'+esc(document.getElementById('resumeSummary').value).replace(/\n/g,'<br>')+'</p><h2>Skills</h2><p class="skills">'+skillsNow.map(esc).join(' · ')+'</p>'+sectionHtml('Projects',projects)+sectionHtml('Certifications',certs)+'<h2>Education</h2><p>'+esc(p.branch||'Engineering')+(p.graduation_year?' · Expected graduation '+esc(p.graduation_year):'')+(p.cgpa?' · CGPA '+esc(p.cgpa):'')+'</p></body></html>';
      const w=window.open('','_blank'); if(!w){alert('Allow pop-ups for CareerNexus to preview your resume.');return;} w.document.open();w.document.write(doc);w.document.close();
    };
  }
  function buildSkills() {
    const section=document.getElementById('skills');if(!section)return;
    section.innerHTML='<div class="page-head"><div><h2>AI Skill Gap Analyzer</h2><p>Compare skills saved in your profile with a selected career role.</p></div><select id="targetRole" class="search">'+Object.keys(roles).map(r=>'<option>'+r+'</option>').join('')+'</select></div><div class="skill-analysis card" id="skillAnalysis"></div><div class="card" style="margin-top:16px"><h3>How to use this analysis</h3><p>Update your skills in My Profile to refresh the comparison. This is a rule-based estimate, not a hiring guarantee or external assessment.</p></div>';
    const render=()=>{
      const p=context().profile||{},skills=p.skills||[],role=document.getElementById('targetRole').value,required=roles[role];
      const matched=required.filter(x=>hasSkill(skills,x)),missing=required.filter(x=>!hasSkill(skills,x)),score=Math.round(matched.length/required.length*100);
      document.getElementById('skillAnalysis').innerHTML='<div><h3>'+esc(role)+'</h3><p>Profile skill match</p><div class="big-score">'+score+'%</div><p>'+matched.length+' of '+required.length+' target skills found in your profile.</p></div><div><h3>Skills to strengthen</h3><div class="skills">'+(missing.length?missing.map(x=>'<span class="need">'+esc(x)+'</span>').join(''):'<span class="have">All listed skills matched</span>')+'</div><h3 style="margin-top:24px">Skills already listed</h3><div class="skills">'+(matched.length?matched.map(x=>'<span class="have">'+esc(x)+' ✓</span>').join(''):'<span class="need">Add relevant skills to your profile</span>')+'</div></div>';
    };
    document.getElementById('targetRole').onchange=render;render();
  }
  function answer(question) {
    const c=context(),p=c.profile||{},jobs=c.jobs||[],q=question.toLowerCase(),skills=p.skills||[];
    if(/eligible|job|intern|opening|company|drive/.test(q)){
      const matches=jobs.filter(j=>(!j.min_cgpa||p.cgpa==null||Number(p.cgpa)>=Number(j.min_cgpa))&&(!j.eligible_branches?.length||!p.branch||j.eligible_branches.some(b=>b.toLowerCase()===String(p.branch).toLowerCase()))&&(!j.graduation_year||!p.graduation_year||Number(j.graduation_year)===Number(p.graduation_year)));
      return matches.length?'I found '+matches.length+' published opportunities that match the academic details currently in your profile: '+matches.slice(0,5).map(j=>j.title+' at '+(j.companies?.name||'a company')).join('; ')+'. Check Jobs & Drives for details.':'I could not find a matching published opportunity yet. Complete your branch, CGPA and graduation year in My Profile, then check Jobs & Drives again.';
    }
    if(/resume|cv|ats/.test(q))return 'Your resume builder now uses your saved profile details. Add a concise summary, measurable project outcomes, relevant technical skills and certifications, then choose Preview / Save as PDF.';
    if(/skill|learn|roadmap|prepare/.test(q))return 'Your profile currently lists: '+(skills.join(', ')||'no skills yet')+'. Open AI Skill Gap Analyzer, choose your target role and focus on the missing skills. Add completed skills to My Profile so the comparison updates.';
    if(/interview/.test(q))return 'Open Interview Schedule to see interviews assigned to your account. Prepare a 60-second introduction, review each job description and practise explaining your projects and technical decisions.';
    if(/assessment|test/.test(q))return 'Open Assessments to review assigned tests, instructions and due dates. Contact the recruiter or placement officer if an assessment link or submission method is missing.';
    if(/application|status|applied/.test(q))return 'Open My Applications to see the current status of each application. Status updates are supplied by the recruiter or placement team.';
    return 'I can help with your live published opportunities, applications, resume, skill gaps, assessments and interviews. Try asking about your eligible jobs or how to improve your resume.';
  }
  function buildChat() {
    const section=document.getElementById('chat');if(!section)return;
    section.innerHTML='<div class="page-head"><div><h2>NexusAI Career Assistant</h2><p>Guided placement support using your current CareerNexus profile and live job listings.</p></div></div><div class="chat card"><div id="messages"><div class="bubble ai">Hello '+esc((context().profile?.full_name||'there').split(' ')[0])+'! Ask me about opportunities, applications, interviews, assessments, your resume or skill gaps.</div></div><div class="quick"><button type="button" data-question="Which jobs am I eligible for?">Eligible jobs</button><button type="button" data-question="How can I improve my resume?">Improve resume</button><button type="button" data-question="What skills should I learn?">Skill advice</button></div><form id="nexusChatForm"><input id="chatInput" placeholder="Ask a career question..." required><button class="btn">Send</button></form><small style="color:#98a2b3">NexusAI uses guided, rule-based responses; it is not connected to a hosted generative AI model.</small></div>';
    const messages=document.getElementById('messages'),input=document.getElementById('chatInput');
    const send=q=>{const value=String(q||'').trim();if(!value)return;messages.insertAdjacentHTML('beforeend','<div class="bubble user">'+esc(value)+'</div><div class="bubble ai">'+esc(answer(value))+'</div>');messages.scrollTop=messages.scrollHeight;input.value='';};
    document.getElementById('nexusChatForm').onsubmit=e=>{e.preventDefault();send(input.value);};
    section.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>send(b.dataset.question));
  }
  function init(){if(!context().profile)return;buildResume();buildSkills();buildChat();}
  window.addEventListener('cn:student-ready',init);if(context().profile)init();
})();
