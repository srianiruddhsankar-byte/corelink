// Sign-in for cloud sync. The only file that creates the Supabase client;
// cards never call Supabase. The app works the same when signed out or offline.
(function () {
  "use strict";

  const config = window.CorelinkConfig || {};
  const listeners = [];
  let client = null;
  let currentUser = null;

  try {
    if (window.supabase && config.supabaseUrl && config.supabaseKey) {
      client = window.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
  } catch (error) {
    console.warn("Corelink sign-in is unavailable.", error);
    client = null;
  }

  function notify() {
    for (const listener of listeners) {
      try {
        listener(currentUser);
      } catch (error) {
        console.error(error);
      }
    }
  }

  if (client) {
    client.auth.onAuthStateChange(function (event, session) {
      const nextUser = session && session.user ? session.user : null;
      const changed = (nextUser && nextUser.id) !== (currentUser && currentUser.id);
      currentUser = nextUser;
      if (changed || event === "SIGNED_OUT") notify();
    });
  }

  // Where Google and the email link send you back: this page, without any hash.
  function returnUrl() {
    return window.location.origin + window.location.pathname;
  }

  function requireClient() {
    if (!client) throw new Error("Sign-in is not available right now. Check your connection and refresh.");
    return client;
  }

  async function signInWithGoogle() {
    const { error } = await requireClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: returnUrl() }
    });
    if (error) throw error;
  }

  async function sendEmailLink(email) {
    const address = typeof email === "string" ? email.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      throw new TypeError("Enter a valid email address.");
    }
    const { error } = await requireClient().auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: returnUrl(), shouldCreateUser: true }
    });
    if (error) throw error;
  }

  async function signOut() {
    const { error } = await requireClient().auth.signOut({ scope: "local" });
    if (error) throw error;
  }

  function onChange(listener) {
    if (typeof listener === "function") listeners.push(listener);
  }

  window.CorelinkAuth = Object.freeze({
    isAvailable: function () { return Boolean(client); },
    getUser: function () { return currentUser; },
    onChange,
    signInWithGoogle,
    sendEmailLink,
    signOut,
    // For the sync module only (NEXT-05c). Cards must not use this.
    getClient: function () { return client; }
  });
})();
