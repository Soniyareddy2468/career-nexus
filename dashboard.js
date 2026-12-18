/* CareerNexus student navigation. Live data and actions are provided by supabase-dashboard.js. */
(() => {
  const views = [...document.querySelectorAll('.view')];
  const links = [...document.querySelectorAll('.sidebar nav a')];
  const titles = {
    overview: 'Student Overview', profile: 'My Student Profile',
    jobs: 'Jobs & Placement Drives', applications: 'My Applications',
    assessments: 'Assessments', interviews: 'Interview Schedule',
    resume: 'Resume Builder', skills: 'AI Skill Gap Analyzer', chat: 'NexusAI'
  };
  window.switchView = function (id) {
    if (!views.some(view => view.id === id)) return;
    views.forEach(view => view.classList.toggle('active', view.id === id));
    links.forEach(link => link.classList.toggle('active', link.dataset.view === id));
    const title = document.getElementById('pageTitle');
    if (title) title.textContent = titles[id] || 'CareerNexus';
    if (id === 'profile' && window.cnRenderProfile) window.cnRenderProfile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  links.forEach(link => link.addEventListener('click', () => window.switchView(link.dataset.view)));
  window.showToast = function (message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = String(message || '');
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 4000);
  };
})();
