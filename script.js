const modal = document.getElementById("loginModal");
const title = document.getElementById("loginTitle");
const subtitle = document.getElementById("loginSubtitle");
const nameField = document.getElementById("nameField");
const roleField = document.getElementById("roleField");
const fullName = document.getElementById("fullName");
const passwordInput = document.getElementById("password");
const authSubmit = document.getElementById("authSubmit");
const authToggle = document.getElementById("authToggle");
const authMessage = document.getElementById("authMessage");

let selectedRole = "Student";
let authMode = "login";
let firebaseModulePromise;

function openLogin(role) {
  selectedRole = role || "Student";
  authMode = "login";
  title.textContent = selectedRole + " Login";
  subtitle.textContent = "Sign in to your CareerNexus " + selectedRole.toLowerCase() + " workspace.";
  nameField.classList.add("hidden");
  roleField.classList.add("hidden");
  fullName.required = false;
  passwordInput.autocomplete = "current-password";
  authSubmit.textContent = "Sign in";
  authToggle.classList.remove("hidden");
  authToggle.textContent = "Create a new account";
  authMessage.textContent = "Secure sign-in powered by Firebase.";
  authMessage.classList.remove("error");
  modal.classList.remove("hidden");
  document.getElementById("email").focus();
}

function closeLogin() {
  modal.classList.add("hidden");
}

function toggleAuthMode() {
  authMode = authMode === "login" ? "register" : "login";
  const registering = authMode === "register";
  title.textContent = registering ? "Create your account" : selectedRole + " Login";
  subtitle.textContent = registering
    ? "Join CareerNexus as a student or recruiter."
    : "Sign in to your CareerNexus " + selectedRole.toLowerCase() + " workspace.";
  nameField.classList.toggle("hidden", !registering);
  roleField.classList.toggle("hidden", !registering);
  fullName.required = registering;
  passwordInput.autocomplete = registering ? "new-password" : "current-password";
  authSubmit.textContent = registering ? "Create account" : "Sign in";
  authToggle.textContent = registering ? "Already have an account? Sign in" : "Create a new account";
  authMessage.textContent = registering
    ? "Use a valid email and a password with at least 6 characters."
    : "Secure sign-in powered by Firebase.";
  authMessage.classList.remove("error");
}

async function handleAuth(event) {
  event.preventDefault();
  authSubmit.disabled = true;
  authSubmit.textContent = authMode === "register" ? "Creating account..." : "Signing in...";
  authMessage.textContent = "Connecting securely to Firebase...";
  authMessage.classList.remove("error");

  try {
    firebaseModulePromise ||= import("./backend/firebase-init.js");
    const firebase = await firebaseModulePromise;
    const email = document.getElementById("email").value.trim();
    const password = passwordInput.value;

    if (authMode === "register") {
      const role = document.getElementById("accountRole").value;
      await firebase.registerAccount({
        name: fullName.value.trim(),
        email,
        password,
        role,
        studentId: ""
      });
      authMessage.textContent = "Account created. Signing you in...";
      const result = await firebase.loginAccount(email, password);
      routeAfterLogin(result.profile.role);
      return;
    }

    const result = await firebase.loginAccount(email, password);
    const actualRole = String(result.profile.role || "").toLowerCase();
    const requestedRole = selectedRole.toLowerCase().replaceAll(" ", "_");
    if (actualRole !== requestedRole) {
      await firebase.signOut(firebase.auth);
      throw new Error("This account is registered as " + actualRole.replaceAll("_", " ") + ". Please choose the matching login.");
    }
    routeAfterLogin(actualRole);
  } catch (error) {
    console.error("CareerNexus authentication error:", error);
    authMessage.textContent = friendlyAuthError(error);
    authMessage.classList.add("error");
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "register" ? "Create account" : "Sign in";
  }
}

function routeAfterLogin(role) {
  const normalized = String(role || "").toLowerCase();
  closeLogin();
  if (normalized === "student") {
    location.href = "dashboard.html";
  } else if (["recruiter", "placement_officer", "super_admin"].includes(normalized)) {
    const label = normalized === "placement_officer" ? "Placement Officer" :
      normalized === "super_admin" ? "Super Admin" : "Recruiter";
    location.href = "portal.html?role=" + encodeURIComponent(label);
  } else {
    throw new Error("Your account has an unsupported role. Contact the placement administrator.");
  }
}

function friendlyAuthError(error) {
  const code = error && error.code;
  const messages = {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-not-found": "No account was found for this email. Create an account first.",
    "auth/wrong-password": "Incorrect password. Please try again.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account already exists with this email. Please sign in.",
    "auth/weak-password": "Choose a stronger password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection."
  };
  return messages[code] || error.message || "Authentication failed. Please try again.";
}

function showToast(message) {
  const element = document.getElementById("toast");
  if (!element) return;
  element.textContent = message;
  element.classList.add("show");
  setTimeout(() => element.classList.remove("show"), 3500);
}

modal.addEventListener("click", event => {
  if (event.target === modal) closeLogin();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeLogin();
});

window.openLogin = openLogin;
window.closeLogin = closeLogin;
window.toggleAuthMode = toggleAuthMode;
window.handleAuth = handleAuth;
window.showToast = showToast;
