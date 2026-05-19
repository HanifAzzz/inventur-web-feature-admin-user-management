(function () {
  "use strict";

  const I = window.Inventur;
  const config = window.InventurSupabaseConfig || {};
  let client;

  function hasConfig() {
    return Boolean(
      config.url &&
      config.anonKey &&
      !config.url.includes("PASTE_") &&
      !config.anonKey.includes("PASTE_")
    );
  }

  function authError(message) {
    const text = message || "Authentication failed";
    I.toast(text, "error");
    throw new Error(text);
  }

  function getClient() {
    if (client) return client;
    if (!hasConfig()) {
      authError("Supabase belum dikonfigurasi. Isi assets/js/supabase-config.js dulu.");
    }
    if (!window.supabase || !window.supabase.createClient) {
      authError("Supabase library belum berhasil dimuat.");
    }

    client = window.supabase.createClient(config.url, config.anonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    });
    return client;
  }

  function currentPageUrl(fileName) {
    return new URL(fileName, location.href).href;
  }

  function ownerPageUrl(fileName) {
    return new URL("../owner/" + fileName, location.href).href;
  }

  function configuredSiteOrigin() {
    if (!config.siteUrl) return "";
    try {
      return new URL(config.siteUrl, location.href).origin;
    } catch (error) {
      return "";
    }
  }

  function authRedirectUrl(fileName) {
    const origin = configuredSiteOrigin();
    if (!origin) return ownerPageUrl(fileName);
    return origin + "/pages/owner/" + fileName;
  }

  function dashboardUrl() {
    return ownerPageUrl("dashboard.html");
  }

  function authDashboardUrl() {
    return authRedirectUrl("dashboard.html");
  }

  function signInUrl() {
    return ownerPageUrl("sign-in.html");
  }

  function authSignInUrl() {
    return authRedirectUrl("sign-in.html");
  }

  function rememberEmail(email, remember) {
    if (remember) {
      localStorage.setItem("inventur.email", email);
      return;
    }
    localStorage.removeItem("inventur.email");
  }

  function storeSession(session) {
    if (!session || !session.user) return;
    localStorage.setItem("inventur.session", JSON.stringify({
      email: session.user.email || "",
      userId: session.user.id,
      signedInAt: Date.now(),
    }));
  }

  function clearLocalSession() {
    localStorage.removeItem("inventur.session");
  }

  function demoSession() {
    const role = localStorage.getItem("inventur.demoRole");
    if (!role) return null;
    return {
      user: {
        id: "demo-" + role,
        email: role + "@inventur.demo",
        user_metadata: {
          full_name: role === "cashier" ? "Demo Cashier" : role === "admin" ? "Demo Admin" : "Demo Owner",
        },
      },
    };
  }

  function isDemoMode() {
    return Boolean(demoSession());
  }

  function startDemo(role) {
    const nextRole = role === "cashier" || role === "admin" ? role : "owner";
    localStorage.setItem("inventur.demoRole", nextRole);
    localStorage.setItem("inventur.session", JSON.stringify({
      email: nextRole + "@inventur.demo",
      userId: "demo-" + nextRole,
      signedInAt: Date.now(),
      demo: true,
    }));
    location.href = nextRole === "cashier" ? ownerPageUrl("pos.html") : dashboardUrl();
  }

  function isSignInPage() {
    return location.pathname.endsWith("/pages/owner/sign-in.html") ||
      location.pathname.endsWith("/pages/owner/register.html");
  }

  async function syncProfile(user, name) {
    if (!user) return;
    const fullName = name || user.user_metadata.full_name || user.user_metadata.name || "";
    await getClient().from("profiles").upsert({
      id: user.id,
      email: user.email,
      full_name: fullName,
      updated_at: new Date().toISOString(),
    });
  }

  async function signInWithPassword(email, password, remember) {
    localStorage.removeItem("inventur.demoRole");
    const result = await getClient().auth.signInWithPassword({ email: email, password: password });
    if (result.error) authError(result.error.message);
    storeSession(result.data.session);
    rememberEmail(email, remember);
    location.href = dashboardUrl();
  }

  async function signUpWithPassword(name, email, password) {
    localStorage.removeItem("inventur.demoRole");
    const result = await getClient().auth.signUp({
      email: email,
      password: password,
      options: {
        data: { full_name: name },
        emailRedirectTo: authDashboardUrl(),
      },
    });
    if (result.error) authError(result.error.message);

    if (result.data.session) {
      storeSession(result.data.session);
      await syncProfile(result.data.user, name);
      location.href = dashboardUrl();
      return;
    }

    localStorage.setItem("inventur.email", email);
    I.toast("Account created. Check your email to confirm sign up.");
  }

  async function signInWithGoogle() {
    localStorage.removeItem("inventur.demoRole");
    const result = await getClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authDashboardUrl() },
    });
    if (result.error) authError(result.error.message);
  }

  async function loadSession() {
    const demo = demoSession();
    if (demo) return demo;
    const result = await getClient().auth.getSession();
    if (result.error) authError(result.error.message);
    storeSession(result.data.session);
    return result.data.session;
  }

  async function requireSession() {
    if (!hasConfig()) return;
    const session = await loadSession();
    if (!session) {
      clearLocalSession();
      if (!isSignInPage()) location.replace(signInUrl());
      throw new Error("Silakan login dulu untuk membuka halaman ini.");
    }
    return session;
  }

  async function redirectIfSignedIn() {
    if (!hasConfig()) return;
    const session = await loadSession();
    if (session) {
      const role = localStorage.getItem("inventur.demoRole");
      location.href = role === "cashier" ? ownerPageUrl("pos.html") : dashboardUrl();
    }
  }

  async function signOut() {
    if (hasConfig() && !isDemoMode()) await getClient().auth.signOut();
    localStorage.removeItem("inventur.demoRole");
    clearLocalSession();
    location.href = signInUrl();
  }

  function initLogoutLinks(root) {
    I.$$('a[href$="sign-in.html"]', root || document).forEach(function (link) {
      const label = I.normalize(link.textContent);
      const icon = link.querySelector('img[src*="logout"]');
      if (label !== "logout" && !icon) return;
      if (link.dataset.inventurLogoutReady === "true") return;
      link.dataset.inventurLogoutReady = "true";
      link.addEventListener("click", function (event) {
        event.preventDefault();
        signOut();
      });
    });
  }

  I.auth = {
    hasConfig: hasConfig,
    getClient: getClient,
    signInWithPassword: signInWithPassword,
    signUpWithPassword: signUpWithPassword,
    signInWithGoogle: signInWithGoogle,
    startDemo: startDemo,
    isDemoMode: isDemoMode,
    authDashboardUrl: authDashboardUrl,
    authSignInUrl: authSignInUrl,
    requireSession: requireSession,
    redirectIfSignedIn: redirectIfSignedIn,
    signOut: signOut,
    initLogoutLinks: initLogoutLinks,
  };

  I.ready(function () {
    initLogoutLinks();
  });

  document.addEventListener("inventur:page:loaded", function () {
    initLogoutLinks();
  });
})();
