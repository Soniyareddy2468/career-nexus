# CareerNexus Firebase backend

This folder adds the first real-backend foundation while keeping the existing static GitHub Pages frontend intact.

## 1. Create a Firebase project

1. Open https://console.firebase.google.com/ and create a project.
2. Add a Web app in Project Overview.
3. Copy the Firebase web configuration.
4. Copy `firebase-config.example.js` to `firebase-config.js` and fill in the values.
5. Do not commit `firebase-config.js` if you prefer to keep project identifiers out of the repository. Firebase web config is not an admin secret, but API restrictions and Firebase Security Rules are still required.

## 2. Enable services

- Authentication → Sign-in method → enable Email/Password.
- Firestore Database → create database.
- Storage → get started.
- In Firestore Rules, publish `firestore.rules`.
- In Storage Rules, publish `storage.rules`.

## 3. Important role security

Public self-registration is intentionally limited to Student and Recruiter roles. Placement Officer and Super Admin accounts must be provisioned by a trusted administrator; never allow a public registration form to grant elevated roles.

## 4. Frontend integration

`firebase-init.js` exports:
- `registerAccount({ name, email, password, role, studentId })`
- `loginAccount(email, password)`
- `getCurrentProfile(user)`
- `onAuthStateChanged`, `signOut`, `auth`, `db`, and `storage`

The current landing page still contains a demo login flow. The next integration step is to connect its forms and role portals to these functions, then migrate jobs, applications, interviews, assessments and notifications from localStorage to Firestore.

## 5. Production checklist

- Add Firebase App Check and API key restrictions.
- Configure authorized domains.
- Create an administrator provisioning process.
- Test every Firestore and Storage rule with the Firebase Emulator Suite.
- Add server-side validation for recruiter approvals and privileged status changes.
- Never place service-account JSON or Admin SDK credentials in this repository or browser code.
