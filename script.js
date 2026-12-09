const modal = document.getElementById('loginModal');
const title = document.getElementById('loginTitle');
const subtitle = document.getElementById('loginSubtitle');
let selectedRole = 'Student';

function openLogin(role) {
  selectedRole = role;
  title.textContent = role + ' Login';
  subtitle.textContent = 'Sign in to your CareerNexus ' + role.toLowerCase() + ' workspace.';
  modal.classList.remove('hidden');
  document.getElementById('email').focus();
}

function closeLogin() {
  modal.classList.add('hidden');
}

modal.addEventListener('click', (event) => {
  if (event.target === modal) closeLogin();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeLogin();
});

async function demoLogin(event) {
  event.preventDefault();

  const client = window.cnSupabase;
  if (!client) {
    showToast('Connection not ready. Refresh the page and try again.');
    return;
  }

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const submitButton = event.submitter || event.target.querySelector('button[type="submit"]');
  const originalText = submitButton ? submitButton.textContent : 'Sign in';

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Signing in...';
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const user = data.user;
    if (!user) throw new Error('Supabase did not return a user account.');

    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('role, full_name')
      .eq('id', user.id)
      .single();

    if (profileError) {
      await client.auth.signOut();
      throw new Error('Could not load your CareerNexus profile. Please contact the placement administrator.');
    }

    const roleRoutes = {
      student: 'dashboard.html',
      recruiter: 'portal.html',
      placement_officer: 'portal.html',
      admin: 'portal.html'
    };
    const expectedRole = {
      Student: 'student',
      Recruiter: 'recruiter',
      'Placement Officer': 'placement_officer',
      'Super Admin': 'admin'
    }[selectedRole];

    if (profile.role !== expectedRole) {
      await client.auth.signOut();
      throw new Error('This account does not have ' + selectedRole + ' access. Please choose the correct login or contact your administrator.');
    }

    closeLogin();
    window.location.href = roleRoutes[profile.role];
  } catch (error) {
    showToast(error.message || 'Sign-in failed. Please try again.');
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  }
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 4500);
}
