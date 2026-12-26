"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSession, signIn as authSignIn, signOut as authSignOut } from "next-auth/react";
import {
  Activity, ArrowLeft, CheckCircle2, Clock, KeyRound, LayoutDashboard,
  LogOut, Moon, Plus, RefreshCw, Search, Shield, ShieldCheck, Sun, Trash2, Users, X,
} from "lucide-react";

async function requestAdminApi(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "The request could not be completed.");
    error.status = response.status;
    error.needsBootstrap = Boolean(result.needs_bootstrap);
    throw error;
  }
  return result;
}

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AdminConsole() {
  const [section, setSection] = useState("overview"); // overview | users | session
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("moodly-theme") === "dark";
  });
  const [sessionUser, setSessionUser] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusCode, setStatusCode] = useState(200);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [authTab, setAuthTab] = useState("signin"); // signin | bootstrap
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // all | admin | user | verified
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatusCode(200);
    try {
      const result = await requestAdminApi("/api/admin");
      setData(result);
      setNeedsBootstrap(false);
    } catch (err) {
      setStatusCode(err.status || 500);
      setNeedsBootstrap(Boolean(err.needsBootstrap));
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getSession()
      .then((session) => {
        if (!cancelled && session?.user) {
          setSessionUser(session.user);
        }
      })
      .catch(() => {});

    requestAdminApi("/api/admin")
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError("");
          setStatusCode(200);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatusCode(err.status || 500);
          setNeedsBootstrap(Boolean(err.needsBootstrap));
          if (err.needsBootstrap) setAuthTab("bootstrap");
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const term = query.trim().toLowerCase();
    return data.users.filter((u) => {
      if (roleFilter === "admin" && u.role !== "admin") return false;
      if (roleFilter === "user" && u.role !== "user") return false;
      if (roleFilter === "verified" && !u.email_verified) return false;
      if (!term) return true;
      return (
        u.email.toLowerCase().includes(term)
        || u.full_name.toLowerCase().includes(term)
        || u.id.toLowerCase().includes(term)
      );
    });
  }, [data, query, roleFilter]);

  async function toggleRole(targetUser) {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    setBusyId(targetUser.id);
    setNotice("");
    setError("");
    try {
      await requestAdminApi(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        body: { role: nextRole },
      });
      setNotice(`Updated ${targetUser.email} to ${nextRole}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function verifyUser(targetUser) {
    setBusyId(targetUser.id);
    setNotice("");
    setError("");
    try {
      await requestAdminApi(`/api/admin/users/${targetUser.id}`, {
        method: "PATCH",
        body: { email_verified: true },
      });
      setNotice(`Verified ${targetUser.email}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function deleteUser(targetUser) {
    const confirmed = window.confirm(
      `Delete ${targetUser.email} and all of their mood check-ins and journal entries? This cannot be undone.`,
    );
    if (!confirmed) return;

    setBusyId(targetUser.id);
    setNotice("");
    setError("");
    try {
      await requestAdminApi(`/api/admin/users/${targetUser.id}`, {
        method: "DELETE",
      });
      setNotice(`Removed ${targetUser.email}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleAdminGateSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const fullName = String(form.get("full_name") || "").trim();

    setAuthSubmitting(true);
    setAuthError("");
    try {
      if (authTab === "bootstrap") {
        await requestAdminApi("/api/auth/register", {
          method: "POST",
          body: { email, password, full_name: fullName, bootstrap_admin: true },
        });
      }

      const signInResult = await authSignIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!signInResult || signInResult.error) {
        setAuthError("Invalid email or password.");
        return;
      }

      const session = await getSession();
      if (session?.user) setSessionUser(session.user);
      await loadAdmin();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleCreateAccount(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("full_name") || "").trim();
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const role = String(form.get("role") || "admin");

    setCreating(true);
    setNotice("");
    setError("");
    try {
      await requestAdminApi("/api/admin/users", {
        method: "POST",
        body: { full_name: fullName, email, password, role },
      });
      setCreateOpen(false);
      setNotice(`Created ${role} account for ${email}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("moodly-theme", next ? "dark" : "light");
    }
  }

  if (loading && !data) {
    return (
      <main className={`admin-gate${darkMode ? " dark-mode" : ""}`}>
        <div className="admin-gate-card">
          <Shield size={24} />
          <p>Verifying admin session…</p>
        </div>
      </main>
    );
  }

  if (statusCode === 401) {
    return (
      <main className={`admin-gate${darkMode ? " dark-mode" : ""}`}>
        <div className="admin-gate-card">
          <span className="admin-gate-badge">Moodly Admin Console</span>
          <h1>{authTab === "bootstrap" ? "Create first admin" : "Admin sign in"}</h1>
          <p>
            {authTab === "bootstrap"
              ? "No admin account exists yet. Register the first administrator account below."
              : "Sign in with an administrator account to access the Moodly operations console."}
          </p>

          {needsBootstrap && (
            <div className="admin-filter-pills" style={{ width: "100%" }}>
              <button
                type="button"
                className={`admin-filter-pill${authTab === "bootstrap" ? " active" : ""}`}
                onClick={() => { setAuthTab("bootstrap"); setAuthError(""); }}
              >
                Register first admin
              </button>
              <button
                type="button"
                className={`admin-filter-pill${authTab === "signin" ? " active" : ""}`}
                onClick={() => { setAuthTab("signin"); setAuthError(""); }}
              >
                Sign in
              </button>
            </div>
          )}

          {authError && <div className="admin-alert is-error" style={{ width: "100%", marginBottom: 0 }}>{authError}</div>}

          <form className="admin-form" onSubmit={handleAdminGateSubmit}>
            {authTab === "bootstrap" && (
              <label className="admin-field">
                <span>Full name</span>
                <input name="full_name" required maxLength={70} placeholder="Admin name" />
              </label>
            )}
            <label className="admin-field">
              <span>Email</span>
              <input name="email" type="email" required placeholder="admin@example.com" />
            </label>
            <label className="admin-field">
              <span>Password</span>
              <input name="password" type="password" required minLength={8} placeholder="At least 8 characters" />
            </label>
            <div className="admin-gate-actions">
              <button type="submit" className="button button-small" disabled={authSubmitting}>
                {authSubmitting ? "Please wait…" : authTab === "bootstrap" ? "Create admin & enter" : "Sign in"}
              </button>
              <Link href="/" className="button button-secondary button-small">Home</Link>
            </div>
          </form>
        </div>
      </main>
    );
  }

  if (statusCode === 403) {
    return (
      <main className={`admin-gate${darkMode ? " dark-mode" : ""}`}>
        <div className="admin-gate-card">
          <span className="admin-gate-badge is-warn">403 · Restricted</span>
          <h1>Admin access required</h1>
          <p>
            Your account does not have admin privileges. Add your email to <code>ADMIN_EMAILS</code> in{" "}
            <code>.env</code> or promote your user role in PostgreSQL, then sign in again.
          </p>
          <div className="admin-gate-actions">
            <Link href="/dashboard" className="button button-small">
              <ArrowLeft size={14} /> Return to user app
            </Link>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => authSignOut({ callbackUrl: "/admin" })}
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (error && !data) {
    return (
      <main className={`admin-gate${darkMode ? " dark-mode" : ""}`}>
        <div className="admin-gate-card">
          <h1>Unable to load admin console</h1>
          <p>{error}</p>
          <div className="admin-gate-actions">
            <button type="button" className="button button-small" onClick={loadAdmin}>
              <RefreshCw size={14} /> Retry
            </button>
            <Link href="/dashboard" className="button button-secondary button-small">User app</Link>
          </div>
        </div>
      </main>
    );
  }

  const stats = data?.stats || {};
  const sessionInfo = data?.session || {};
  const totalMoodCount = (data?.mood_breakdown || []).reduce((sum, item) => sum + item.count, 0);

  return (
    <div className={`admin-shell${darkMode ? " dark-mode" : ""}`}>
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark"><Shield size={18} /></span>
          <div>
            <strong>moodly</strong>
            <small>ADMIN CONSOLE</small>
          </div>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          <button
            type="button"
            className={`admin-nav-btn${section === "overview" ? " active" : ""}`}
            onClick={() => setSection("overview")}
          >
            <LayoutDashboard size={16} /> Overview
          </button>
          <button
            type="button"
            className={`admin-nav-btn${section === "users" ? " active" : ""}`}
            onClick={() => setSection("users")}
          >
            <Users size={16} /> Accounts
            <span className="admin-nav-count">{stats.total_users ?? 0}</span>
          </button>
          <button
            type="button"
            className={`admin-nav-btn${section === "session" ? " active" : ""}`}
            onClick={() => setSection("session")}
          >
            <KeyRound size={16} /> JWT &amp; Security
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <Link href="/dashboard" className="admin-nav-btn">
            <ArrowLeft size={16} /> Switch to User App
          </Link>
          <button
            type="button"
            className="admin-nav-btn"
            onClick={() => authSignOut({ callbackUrl: "/sign-in" })}
          >
            <LogOut size={16} /> Sign out
          </button>
          <div className="admin-operator">
            <small>Signed in as</small>
            <strong>{sessionUser?.email || "Admin"}</strong>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <span className="admin-env-dot" />
            <strong>
              {section === "overview" ? "System Overview" : section === "users" ? "Account Management" : "JWT Session & Security"}
            </strong>
          </div>
          <div className="admin-topbar-right">
            <span className="admin-session-chip">
              <Clock size={13} />
              JWT · {sessionInfo.max_age_days || 7}d · ends {formatDateTime(sessionInfo.expires_at)}
            </span>
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                setSection("users");
                setCreateOpen(true);
              }}
            >
              <Plus size={14} /> New account
            </button>
            <button
              type="button"
              className="admin-refresh-btn"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
              title={darkMode ? "Light theme" : "Dark theme"}
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button type="button" className="admin-refresh-btn" onClick={loadAdmin} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </header>

        <div className="admin-content">
          {notice && <div className="admin-alert is-success" role="status">{notice}</div>}
          {error && <div className="admin-alert is-error" role="status">{error}</div>}

          {section === "overview" && (
            <>
              <div className="admin-kpi-grid">
                <div className="admin-kpi"><span>Total Accounts</span><strong>{stats.total_users ?? 0}</strong><small>{stats.verified_users ?? 0} verified</small></div>
                <div className="admin-kpi"><span>Active (7 days)</span><strong>{stats.active_users_7d ?? 0}</strong><small>Recent check-ins</small></div>
                <div className="admin-kpi"><span>Mood Check-ins</span><strong>{stats.total_moods ?? 0}</strong><small>All-time entries</small></div>
                <div className="admin-kpi"><span>Journal Notes</span><strong>{stats.total_journals ?? 0}</strong><small>All-time notes</small></div>
                <div className="admin-kpi"><span>Administrators</span><strong>{stats.admin_users ?? 0}</strong><small>Elevated access</small></div>
              </div>

              <div className="admin-split">
                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <h2><Activity size={15} /> Platform Mood Distribution</h2>
                    <span>{totalMoodCount} total</span>
                  </div>
                  <div className="admin-bars">
                    {(data?.mood_breakdown || []).map((item) => {
                      const pct = totalMoodCount ? Math.round((item.count / totalMoodCount) * 100) : 0;
                      return (
                        <div className="admin-bar-row" key={item.id}>
                          <span className="admin-bar-label">{item.emoji} {item.label}</span>
                          <div className="admin-bar-track">
                            <div className="admin-bar-fill" style={{ width: `${pct}%`, background: item.text }} />
                          </div>
                          <span className="admin-bar-val">{item.count} ({pct}%)</span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <h2><Users size={15} /> Recent Sign-ups</h2>
                    <button type="button" className="admin-link-btn" onClick={() => setSection("users")}>View all</button>
                  </div>
                  <div className="admin-recent-list">
                    {(data?.users || []).slice(0, 5).map((u) => (
                      <div className="admin-recent-row" key={u.id}>
                        <div>
                          <strong>{u.full_name || "Unnamed user"}</strong>
                          <small>{u.email}</small>
                        </div>
                        <span className={`admin-role-tag${u.role === "admin" ? " is-admin" : ""}`}>{u.role}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {section === "users" && (
            <section className="admin-panel">
              <div className="admin-users-toolbar">
                <div className="admin-filter-pills">
                  {[
                    { id: "all", label: "All" },
                    { id: "admin", label: "Admins" },
                    { id: "user", label: "Users" },
                    { id: "verified", label: "Verified" },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      className={`admin-filter-pill${roleFilter === pill.id ? " active" : ""}`}
                      onClick={() => setRoleFilter(pill.id)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
                <label className="admin-search-box">
                  <Search size={14} />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter by name, email, or UUID…"
                    aria-label="Filter accounts"
                  />
                </label>
                <button type="button" className="button button-small" onClick={() => setCreateOpen((prev) => !prev)}>
                  <Plus size={14} /> New account
                </button>
              </div>

              {createOpen && (
                <form className="admin-create-box" onSubmit={handleCreateAccount}>
                  <div className="admin-panel-head" style={{ marginBottom: 12 }}>
                    <h2>Create new account</h2>
                    <button type="button" className="admin-action-btn" onClick={() => setCreateOpen(false)} aria-label="Close">
                      <X size={13} />
                    </button>
                  </div>
                  <div className="admin-create-grid">
                    <label className="admin-field">
                      <span>Full name</span>
                      <input name="full_name" required maxLength={70} placeholder="Full name" />
                    </label>
                    <label className="admin-field">
                      <span>Email</span>
                      <input name="email" type="email" required placeholder="user@example.com" />
                    </label>
                    <label className="admin-field">
                      <span>Password</span>
                      <input name="password" type="password" required minLength={8} placeholder="At least 8 characters" />
                    </label>
                    <label className="admin-field">
                      <span>Role</span>
                      <select name="role" defaultValue="admin">
                        <option value="admin">admin</option>
                        <option value="user">user</option>
                      </select>
                    </label>
                  </div>
                  <div className="admin-gate-actions">
                    <button type="submit" className="button button-small" disabled={creating}>
                      {creating ? "Creating…" : "Create account"}
                    </button>
                  </div>
                </form>
              )}

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Role</th>
                      <th>Verification</th>
                      <th>Moods</th>
                      <th>Journals</th>
                      <th>Joined</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === sessionUser?.id;
                      const isBusy = busyId === u.id;
                      return (
                        <tr key={u.id}>
                          <td data-label="Account">
                            <div className="admin-user-cell">
                              <strong>{u.full_name || "Unnamed user"}</strong>
                              <small>{u.email}</small>
                              <code className="admin-uuid">{u.id.slice(0, 8)}…</code>
                            </div>
                          </td>
                          <td data-label="Role">
                            <span className={`admin-role-tag${u.role === "admin" ? " is-admin" : ""}`}>
                              {u.role === "admin" && <ShieldCheck size={12} />}
                              {u.role}
                            </span>
                          </td>
                          <td data-label="Status">
                            <span className="admin-verified">
                              {u.email_verified ? <><CheckCircle2 size={13} color="#22c55e" /> Verified</> : "Pending"}
                            </span>
                          </td>
                          <td data-label="Moods">{u.mood_count}</td>
                          <td data-label="Journals">{u.journal_count}</td>
                          <td data-label="Joined">{formatDateTime(u.created_at)}</td>
                          <td data-label="Actions">
                            <div className="admin-row-actions">
                              {!u.email_verified && (
                                <button
                                  type="button"
                                  className="admin-action-btn"
                                  disabled={isBusy}
                                  onClick={() => verifyUser(u)}
                                >
                                  <CheckCircle2 size={13} /> Verify
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-action-btn"
                                disabled={isBusy || isSelf || u.is_env_admin}
                                onClick={() => toggleRole(u)}
                                title={u.is_env_admin ? "Configured via ADMIN_EMAILS" : isSelf ? "Cannot demote yourself" : ""}
                              >
                                {u.role === "admin" ? "Demote" : "Promote"}
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn is-danger"
                                disabled={isBusy || isSelf}
                                onClick={() => deleteUser(u)}
                                aria-label={`Delete ${u.email}`}
                                title={isSelf ? "Use Settings to delete your own account" : "Delete user"}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!filteredUsers.length && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center", color: "#94a3b8", padding: 28 }}>
                          No accounts match your current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === "session" && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2><KeyRound size={15} /> Active JWT Session Policy</h2>
              </div>
              <div className="admin-kv-list">
                <div className="admin-kv"><span>Session Strategy</span><strong>Stateless JWT (HTTP-only cookie)</strong></div>
                <div className="admin-kv"><span>Absolute Lifetime</span><strong>{sessionInfo.max_age_days || 7} days (604,800 seconds)</strong></div>
                <div className="admin-kv"><span>Current Session Ends</span><strong>{formatDateTime(sessionInfo.expires_at)}</strong></div>
                <div className="admin-kv"><span>Operator Email</span><strong>{sessionUser?.email || "—"}</strong></div>
                <div className="admin-kv"><span>Operator Role</span><strong>{sessionUser?.role || "admin"}</strong></div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
