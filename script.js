const modal = document.getElementById('loginModal');
const title = document.getElementById('loginTitle');
const subtitle = document.getElementById('loginSubtitle');
let selectedRole = 'Student';
let authMode = 'signin';

function clearLoginFields() {
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  if (email) email.value = authMode === 'signin' ? 'soniyareddy632@gmail.com' : '';
  if (password) password.value = '';
}

function openLogin(role) {
  selectedRole = role || 'Student';
  authMode = 'signin';
  clearLoginFields();
  updateAuthForm();
  modal.classList.remove('hidden');
  document.getElementById('email').focus();
}

function closeLogin() {
  modal.classList.add('hidden');
  clearLoginFields();
}

function updateAuthForm() {
  const heading = authMode === 'signup' ? 'Create student account' : selectedRole + ' Login';
  title.textContent = heading;
  subtitle.textContent = authMode === 'signup'
    ? 'Create your free CareerNexus student account.'
    : 'Sign in to your CareerNexus ' + selectedRole.toLowerCase() + ' workspace.';
  const submit = modal.querySelector('button[type="submit"]');
  if (submit) submit.textContent = authMode === 'signup' ? 'Create account' : 'Sign in';
  const nameField = document.getElementById('fullNameField');
  if (nameField) nameField.hidden = authMode !== 'signup';
  const modeLink = document.getElementById('authModeLink');
  if (modeLink) modeLink.textContent = authMode === 'signup'
    ? 'Already have an account? Sign in'
    : "New student? Create an account";
  const note = modal.querySelector('.demo-note');
  if (note) note.textContent = authMode === 'signup'
    ? 'Student accounts are created with student access. Staff roles are assigned by an administrator.'
    : 'Use the email and password registered with CareerNexus.';
}

function toggleAuthMode() {
  authMode = authMode === 'signin' ? 'signup' : 'signin';
  selectedRole = 'Student';
  clearLoginFields();
  updateAuthForm();
}

modal.addEventListener('click', (event) => {
  if (event.target === modal) closeLogin();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeLogin();
});

async function demoLogin(event) {
  event.preventDefault();
  if (authMode === 'signup') return demoSignup(event);

  const client = window.cnSupabase;
  if (!client) return showToast('Supabase connection is not ready. Refresh and try again.');

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const submitButton = event.submitter || event.target.querySelector('button[type="submit"]');
  const originalText = submitButton ? submitButton.textContent : 'Sign in';
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Signing in...'; }

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const user = data.user;
    if (!user) throw new Error('Supabase did not return a user account.');

    const { data: profile, error: profileError } = await client
      .from('profiles').select('role, full_name').eq('id', user.id).single();
    if (profileError || !profile) {
      await client.auth.signOut();
      throw new Error('Your CareerNexus profile was not found. Ask the administrator to check the profiles table and signup trigger.');
    }

    const expectedRole = {
      Student: 'student',
      Recruiter: 'recruiter',
      'Placement Officer': 'placement_officer',
      'Super Admin': 'admin'
    }[selectedRole];

    if (profile.role !== expectedRole) {
      await client.auth.signOut();
      throw new Error('This account does not have ' + selectedRole + ' access. Choose the correct login or contact your administrator.');
    }

    closeLogin();
    const routes = { student: 'dashboard.html', recruiter: 'portal.html?role=Recruiter',
      placement_officer: 'portal.html?role=Placement%20Officer', admin: 'portal.html?role=Super%20Admin' };
    window.location.href = routes[profile.role];
  } catch (error) {
    showToast(error.message || 'Sign-in failed. Please try again.');
  } finally {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalText; }
  }
}

async function demoSignup(event) {
  event.preventDefault();
  const client = window.cnSupabase;
  if (!client) return showToast('Supabase connection is not ready. Refresh and try again.');

  const fullName = document.getElementById('fullName').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!fullName) return showToast('Please enter your full name.');
  if (password.length < 8) return showToast('Use a password with at least 8 characters.');

  const submitButton = event.submitter || event.target.querySelector('button[type="submit"]');
  const originalText = submitButton ? submitButton.textContent : 'Create account';
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Creating account...'; }

  try {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });
    if (error) throw error;
    if (data.session) {
      showToast('Account created. You can now sign in.');
    } else {
      showToast('Account created. Check your email to confirm, then sign in.');
    }
    authMode = 'signin';
    selectedRole = 'Student';
    clearLoginFields();
    updateAuthForm();
  } catch (error) {
    const message = String(error.message || '').toLowerCase();
    if (message.includes('rate limit') || message.includes('email rate') || message.includes('email limit')) {
      showToast('Supabase email limit reached. Please wait before trying again, or ask the project owner to configure custom SMTP in Supabase Authentication settings. Do not keep clicking Create account.');
    } else if (message.includes('already registered') || message.includes('already been registered')) {
      showToast('This email is already registered. Switch to Sign in or use Forgot password.');
    } else {
      showToast(error.message || 'Could not create your account.');
    }
  } finally {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalText; }
  }
}

async function resetPassword() {
  const client = window.cnSupabase;
  const email = document.getElementById('email').value.trim();
  if (!client) return showToast('Supabase connection is not ready.');
  if (!email) return showToast('Enter your email address first.');
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });
  showToast(error ? error.message : 'Password reset link sent. Check your email.');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 4500);
}

window.openLogin = openLogin;
window.closeLogin = closeLogin;
window.demoLogin = demoLogin;
window.toggleAuthMode = toggleAuthMode;
window.resetPassword = resetPassword;
