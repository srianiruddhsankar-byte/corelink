// Sign-in for cloud sync. The only file that creates the Supabase client;
// cards never call Supabase. The app works the same when signed out or offline.
(function () {
  "use strict";

  const config = window.CorelinkConfig || {};
  const listeners = [];
  let client = null;
  let currentUser = null;
  // Google gives a calendar refresh token once, right after "Connect Google
  // Calendar" (NEXT-07). It is handed to js/calendar.js and not kept here.
  let googleRefreshToken = "";
  const tokenListeners = [];
  // Read all calendars, and make/change/remove only the events Corelink creates for chosen tasks (NEXT-25).
  const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events";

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
      if (session && session.provider_refresh_token) {
        googleRefreshToken = session.provider_refresh_token;
        // Later, so listeners may call Supabase outside this callback.
        setTimeout(function () { tokenListeners.forEach(function (listener) { listener(); }); }, 0);
      }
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

  // Asks Google for calendar access (read, plus events for chosen tasks). A Google account signs in again;
  // an email-link account links Google (needs "manual linking" on in Supabase).
  async function connectGoogleCalendar() {
    const auth = requireClient().auth;
    const options = {
      redirectTo: returnUrl(),
      scopes: CALENDAR_SCOPE,
      queryParams: { access_type: "offline", prompt: "consent" }
    };
    const hasGoogle = !currentUser || (currentUser.identities || []).some(function (identity) { return identity.provider === "google"; });
    const { error } = hasGoogle
      ? await auth.signInWithOAuth({ provider: "google", options })
      : await auth.linkIdentity({ provider: "google", options });
    if (error) throw error;
  }

  function takeGoogleRefreshToken() {
    const token = googleRefreshToken;
    googleRefreshToken = "";
    return token;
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

  // I-009: removes the signed-in user and, through "on delete cascade", every row
  // they own online (migration 006). Data on this device stays.
  async function deleteAccount() {
    const client = requireClient();
    const { error } = await client.rpc("delete_my_account");
    if (error) throw error;
    await client.auth.signOut({ scope: "local" });
  }

  function onChange(listener) {
    if (typeof listener === "function") listeners.push(listener);
  }

  window.CorelinkAuth = Object.freeze({
    isAvailable: function () { return Boolean(client); },
    getUser: function () { return currentUser; },
    onChange,
    signInWithGoogle,
    connectGoogleCalendar,
    takeGoogleRefreshToken,
    onGoogleToken: function (listener) { if (typeof listener === "function") tokenListeners.push(listener); },
    sendEmailLink,
    signOut,
    deleteAccount,
    // For the sync and calendar modules only. Cards must not use this.
    getClient: function () { return client; }
  });
})();
