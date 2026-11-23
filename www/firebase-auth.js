/* LIFORA Email + Password Authentication — Firebase compat SDK */
(function () {
  const config = {
    apiKey: "AIzaSyAfKyUy3tWSKyRKtnJBMtKiaVVpb7Gn-2Q",
    authDomain: "lifora-30a21.firebaseapp.com",
    projectId: "lifora-30a21",
    storageBucket: "lifora-30a21.firebasestorage.app",
    messagingSenderId: "472133841604",
    appId: "1:472133841604:android:3cc20e05b6624a4fae0f91"
  };

  const loadSdk = src => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load Firebase. Check your internet connection."));
    document.head.appendChild(script);
  });

  const $ = id => document.getElementById(id);
  let mode = "login";
  let auth = null;

  function status(message, isError) {
    const node = $("authStatus");
    if (node) {
      node.textContent = message;
      node.style.color = isError ? "#f0a0a0" : "#c7b58e";
    }
  }

  function friendlyError(error) {
    const messages = {
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/user-not-found": "No account found with this email. Create an account first.",
      "auth/wrong-password": "Incorrect password. Please try again.",
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/email-already-in-use": "This email already has an account. Please sign in.",
      "auth/weak-password": "Use a password with at least 6 characters.",
      "auth/too-many-requests": "Too many attempts. Please wait and try again.",
      "auth/network-request-failed": "Network error. Check your internet connection."
    };
    return messages[error.code] || error.message || "Something went wrong. Please try again.";
  }

  function setMode(next) {
    mode = next;
    $("authTitle").textContent = mode === "register" ? "Create Your LIFORA Account" : "Welcome to LIFORA";
    $("authDesc").textContent = mode === "register"
      ? "Register with your email address and create a password."
      : "Sign in with your email and password.";
    $("emailLoginBtn").textContent = mode === "register" ? "Create Account" : "Sign In";
    $("createAccountBtn").textContent = mode === "register" ? "Back to Sign In" : "Create New Account";
    $("forgotPasswordBtn").classList.toggle("hidden", mode === "register");
    $("liforaPassword").autocomplete = mode === "register" ? "new-password" : "current-password";
    $("registerNameWrap").classList.toggle("hidden", mode !== "register");
    $("registerName").required = mode === "register";
    status("");
  }

  async function boot() {
    try {
      await loadSdk("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
      await loadSdk("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
      await loadSdk("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js");
      if (!firebase.apps.length) firebase.initializeApp(config);
      auth = firebase.auth();
      const db = firebase.firestore();
      window.liforaCloudSave = async function (records) {
        const user = auth.currentUser;
        if (!user || window.liforaSyncing) return;
        try {
          await db.collection("liforaBackups").doc(user.uid).set({
            records: records,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          const note = document.getElementById("cloudSyncStatus");
          if (note) note.textContent = "Cloud backup: Synced";
        } catch (error) {
          const note = document.getElementById("cloudSyncStatus");
          if (note) note.textContent = "Cloud backup: Not synced";
          console.error("LIFORA cloud backup failed", error);
        }
      };
      window.liforaCloudSync = async function () {
        const user = auth.currentUser;
        if (!user) return;
        window.liforaCurrentUid = user.uid;
        window.liforaSyncing = true;
        const note = document.getElementById("cloudSyncStatus");
        if (note) note.textContent = "Cloud backup: Syncing…";
        try {
          const ref = db.collection("liforaBackups").doc(user.uid);
          const snapshot = await ref.get();
          const localKey = "lifora_records_" + user.uid;
          let local = [];
          try { local = JSON.parse(localStorage.getItem(localKey) || "[]"); } catch (_) {}
          // The cloud copy is the source of truth once it exists. This prevents
          // deleted records from being reintroduced from an older local copy.
          const records = snapshot.exists && Array.isArray(snapshot.data().records)
            ? snapshot.data().records
            : local;
          localStorage.setItem(localKey, JSON.stringify(records));
          await ref.set({
            records,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          if (typeof window.load === "function") window.load();
          if (typeof window.render === "function") window.render();
          if (note) note.textContent = "Cloud backup: Synced";
        } catch (error) {
          console.error("LIFORA cloud sync failed", error);
          if (note) note.textContent = "Cloud backup: Sync failed — check connection";
        } finally {
          window.liforaSyncing = false;
        }
      };
      window.liforaAcceptTerms = async function(uid, version) {
        await db.collection("liforaUserProfiles").doc(uid).set({
          termsAccepted: true,
          termsVersion: version,
          termsAcceptedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      };
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      // Show the welcome page on every fresh app launch.
      window.liforaWelcomePassed = false;
      window.continueFromLiforaWelcome = function () {
        window.liforaWelcomePassed = true;
        const welcome = $("welcomeView");
        if (welcome) welcome.classList.add("hidden");
        if (auth && auth.currentUser) {
          $("termsView").classList.add("hidden");
          $("loginView").classList.add("hidden");
          $("appView").classList.remove("hidden");
          if (typeof window.openApp === "function") window.openApp();
        } else {
          $("appView").classList.add("hidden");
          $("loginView").classList.remove("hidden");
        }
      };

      $("emailLoginForm").addEventListener("submit", async event => {
        event.preventDefault();
        const email = $("liforaEmail").value.trim();
        const password = $("liforaPassword").value;
        const displayName = $("registerName").value.trim();
        const button = $("emailLoginBtn");
        button.disabled = true;
        status(mode === "register" ? "Creating your account…" : "Signing in…");
        try {
          if (mode === "register") {
            // Mark this account as a first-time registration before Firebase emits auth state.
            localStorage.setItem("lifora_pending_terms_registration", "1");
            const credential = await auth.createUserWithEmailAndPassword(email, password);
            localStorage.setItem("lifora_pending_terms_" + credential.user.uid, "1");
            await db.collection("liforaUserProfiles").doc(credential.user.uid).set({
              termsAccepted: false,
              termsVersion: "1.0",
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            localStorage.removeItem("lifora_pending_terms_registration");
            if (displayName) await credential.user.updateProfile({ displayName });
          } else {
            await auth.signInWithEmailAndPassword(email, password);
          }
        } catch (error) {
          localStorage.removeItem("lifora_pending_terms_registration");
          status(friendlyError(error), true);
        } finally {
          button.disabled = false;
        }
      });

      $("createAccountBtn").addEventListener("click", () => {
        setMode(mode === "register" ? "login" : "register");
      });

      $("forgotPasswordBtn").addEventListener("click", async () => {
        const email = $("liforaEmail").value.trim();
        if (!email) {
          status("Enter your email address first. We will send a password reset link.", true);
          $("liforaEmail").focus();
          return;
        }
        try {
          await auth.sendPasswordResetEmail(email);
          status("Password reset link sent. Check your email inbox.");
        } catch (error) {
          status(friendlyError(error), true);
        }
      });

      window.logout = async function () {
        try {
          await auth.signOut();
        } catch (error) {
          status(friendlyError(error), true);
        }
      };

      auth.onAuthStateChanged(async user => {
        window.liforaCurrentUid = user ? user.uid : null;
        if (user) {
          const pending = localStorage.getItem("lifora_pending_terms_" + user.uid) === "1" || localStorage.getItem("lifora_pending_terms_registration") === "1";
          if (pending) {
            showTermsGate();
          } else {
            try {
              const termsDoc = await db.collection("liforaUserProfiles").doc(user.uid).get();
              if (termsDoc.exists && (termsDoc.data().termsAccepted !== true || termsDoc.data().termsVersion !== "1.0")) {
                showTermsGate();
                return;
              }
            } catch (error) {
              console.error("Could not verify LIFORA terms status", error);
              status("Could not verify Terms & Conditions. Please check your connection.", true);
              return;
            }
            if (!window.liforaWelcomePassed) {
              $("termsView").classList.add("hidden");
              $("loginView").classList.add("hidden");
              $("appView").classList.add("hidden");
              $("welcomeView").classList.remove("hidden");
              return;
            }
            $("welcomeView").classList.add("hidden");
            $("termsView").classList.add("hidden");
            $("loginView").classList.add("hidden");
            $("appView").classList.remove("hidden");
            const account = document.getElementById("accountEmail");
            if (account) account.textContent = user.email || "";
            if (typeof openApp === "function") openApp();
          }
        } else {
          $("termsView").classList.add("hidden");
          $("appView").classList.add("hidden");
          if (!window.liforaWelcomePassed) {
            $("loginView").classList.add("hidden");
            $("welcomeView").classList.remove("hidden");
          } else {
            $("welcomeView").classList.add("hidden");
            $("loginView").classList.remove("hidden");
          }
          $("liforaPassword").value = "";
          $("registerName").value = "";
          setMode("login");
        }
      });
    } catch (error) {
      status("Firebase setup failed: " + friendlyError(error), true);
    }
  }

  setMode("login");
  boot();
})();
