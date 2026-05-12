import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch, parseResponseJson } from "../api";
import Navbar from "../components/Navbar";

function parseSysSegment(segment) {
  if (!segment) return null;
  const decoded = decodeURIComponent(segment);
  const prefix = "sys_id=";
  if (!decoded.startsWith(prefix)) {
    return null;
  }
  return decoded.slice(prefix.length);
}

function formatDisplayDate(value) {
  if (value == null || value === "") return "—";
  const s = String(value).trim();
  const normalized = s.includes("T") ? s : s.replace(" ", "T");
  const d = new Date(normalized);
  if (!Number.isNaN(d.getTime())) {
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${hh}:${mm} ${day}.${month}.${year}`;
  }
  return s;
}

function readSessionCreatorName() {
  try {
    const raw = sessionStorage.getItem("user");
    if (!raw) return "—";
    const u = JSON.parse(raw);
    return u.name || u.email || "—";
  } catch {
    return "—";
  }
}

function dash(value) {
  if (value == null || value === "") return "—";
  return String(value);
}

export default function UserDetailPage() {
  const navigate = useNavigate();
  const { sysSegment } = useParams();
  const sysId = useMemo(() => parseSysSegment(sysSegment), [sysSegment]);
  const isNew = sysId === "new";

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [openedAt] = useState(() => new Date());
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!sessionStorage.getItem("token")) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!sessionStorage.getItem("token")) return;

    if (!sysId) {
      setError("Invalid URL. Expected format: /sys_user/sys_id=<id>");
      setLoading(false);
      return;
    }

    if (isNew) {
      setItem(null);
      setEmail("");
      setName("");
      setPassword("");
      setLoading(false);
      setError("");
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await apiFetch(`/sys_user/${encodeURIComponent(sysId)}`);
        const data = await parseResponseJson(res);
        if (!res.ok) {
          throw new Error(data.message || "Not found");
        }
        if (!cancelled && data.item) {
          setItem(data.item);
          setEmail(data.item.email || "");
          setName(data.item.name || "");
        }
      } catch (e) {
        if (!cancelled) {
          setError(e.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [sysId, isNew]);

  const createdOnDisplay = useMemo(() => {
    if (item?.created_at) return formatDisplayDate(item.created_at);
    if (isNew) return formatDisplayDate(openedAt);
    return "—";
  }, [item?.created_at, isNew, openedAt]);

  const createdByDisplay = useMemo(() => {
    if (item) return item.created_by_name || dash(item.created_by);
    if (isNew) return readSessionCreatorName();
    return "—";
  }, [item, isNew]);

  const modifiedOnDisplay = useMemo(() => {
    if (!item) return "—";
    const raw = item.modified_at || item.created_at;
    return formatDisplayDate(raw);
  }, [item]);

  const modifiedByDisplay = useMemo(() => {
    if (!item) return "—";
    return (
      item.modified_by_name ||
      item.created_by_name ||
      dash(item.modified_by ?? item.created_by)
    );
  }, [item]);

  const passwordTooShort = isNew && password.length > 0 && password.length < 6;

  async function handleSubmit(event) {
    event.preventDefault();
    setSaveError("");
    setSaving(true);

    try {
      if (isNew) {
        if (password.length < 6) {
          setSaveError("Password must be at least 6 characters.");
          setSaving(false);
          return;
        }
        const res = await apiFetch("/sys_user", {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            name: name || undefined
          })
        });
        const data = await parseResponseJson(res);
        if (!res.ok) {
          throw new Error(data.message || "Could not create user");
        }
        if (!data.item?.sys_id) {
          throw new Error("Invalid response after create");
        }
        navigate(`/sys_user/sys_id=${encodeURIComponent(data.item.sys_id)}`, { replace: true });
        return;
      }

      const res = await apiFetch(`/sys_user/${encodeURIComponent(sysId)}`, {
        method: "PUT",
        body: JSON.stringify({ email, name })
      });
      const data = await parseResponseJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Could not save");
      }
      if (data.item) {
        setItem(data.item);
      }
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-with-nav">
      <Navbar />
      <div className="detail-page-body">
        <div className="detail-toolbar">
          <button type="button" className="btn-back" onClick={() => navigate(-1)}>
            Back
          </button>
          <h1 className="detail-toolbar-title">{isNew ? "New user" : "User"}</h1>
        </div>

        <main className="detail-main">
          {loading && <p className="muted detail-status">Loading...</p>}
          {error && <p className="message message-error detail-status">{error}</p>}

          {(!loading || isNew) && !error && (
            <div className="detail-form-wrap">
              <form className="user-form card card-detail" onSubmit={handleSubmit}>
                <div className="form-field">
                  <label htmlFor="user-email">Email</label>
                  <input
                    id="user-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="user-name">Name</label>
                  <input
                    id="user-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </div>

                {isNew && (
                  <div className="form-field">
                    <label htmlFor="user-password">Password</label>
                    <input
                      id="user-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    {passwordTooShort && (
                      <p className="field-help field-help-error">At least 6 characters.</p>
                    )}
                  </div>
                )}

                <div className="form-field form-field-readonly">
                  <span className="readonly-label">Created on</span>
                  <span className="readonly-value">{createdOnDisplay}</span>
                </div>

                <div className="form-field form-field-readonly">
                  <span className="readonly-label">Created by</span>
                  <span className="readonly-value">{createdByDisplay}</span>
                </div>

                <div className="form-field form-field-readonly">
                  <span className="readonly-label">Modified on</span>
                  <span className="readonly-value">{modifiedOnDisplay}</span>
                </div>

                <div className="form-field form-field-readonly">
                  <span className="readonly-label">Modified by</span>
                  <span className="readonly-value">{modifiedByDisplay}</span>
                </div>

                {saveError && <p className="message message-error">{saveError}</p>}

                <button type="submit" className="btn-save" disabled={saving}>
                  {saving ? "Saving..." : "Save"}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
