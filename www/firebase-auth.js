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
    status("");
  }

  async function boot() {
    try {
      await loadSdk("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
      await loadSdk("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
      if (!firebase.apps.length) firebase.initializeApp(config);
      auth = firebase.auth();
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);

      $("emailLoginForm").addEventListener("submit", async event => {
        event.preventDefault();
        const email = $("liforaEmail").value.trim();
        const password = $("liforaPassword").value;
        const button = $("emailLoginBtn");
        button.disabled = true;
        status(mode === "register" ? "Creating your account…" : "Signing in…");
        try {
          if (mode === "register") {
            await auth.createUserWithEmailAndPassword(email, password);
          } else {
            await auth.signInWithEmailAndPassword(email, password);
          }
        } catch (error) {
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

      auth.onAuthStateChanged(user => {
        if (user) {
          $("loginView").classList.add("hidden");
          $("appView").classList.remove("hidden");
          if (typeof openApp === "function") openApp();
        } else {
          $("appView").classList.add("hidden");
          $("loginView").classList.remove("hidden");
          $("liforaPassword").value = "";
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
