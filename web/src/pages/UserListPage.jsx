import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, parseResponseJson } from "../api";
import Navbar from "../components/Navbar";

function compareRows(a, b, key, dir) {
  const mult = dir === "asc" ? 1 : -1;
  const va = a[key];
  const vb = b[key];
  const sa = va == null ? "" : String(va);
  const sb = vb == null ? "" : String(vb);
  if (key === "created_at") {
    return mult * sa.localeCompare(sb, undefined, { numeric: true });
  }
  return mult * sa.localeCompare(sb, undefined, { sensitivity: "base", numeric: true });
}

export default function UserListPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState({ key: "sys_id", dir: "asc" });
  const sortKey = sort.key;
  const sortDir = sort.dir;

  useEffect(() => {
    if (!sessionStorage.getItem("token")) {
      navigate("/", { replace: true });
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await apiFetch("/sys_user");
        const data = await parseResponseJson(res);
        if (!res.ok) {
          throw new Error(data.message || "Could not load users");
        }
        if (!cancelled) {
          setItems(data.items || []);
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
  }, [navigate]);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => compareRows(a, b, sortKey, sortDir));
  }, [items, sortKey, sortDir]);

  function handleSort(key) {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }
    );
  }

  function sortIndicator(key) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  }

  return (
    <div className="page-with-nav">
      <Navbar />
      <main className="main-content main-content-fill">
        <section className="users-shell">
          <div className="users-heading-row">
            <h1 className="page-heading users-heading">Users</h1>
            <button
              type="button"
              className="btn-create-user"
              onClick={() => navigate("/sys_user/sys_id=new")}
            >
              Create new user
            </button>
          </div>

          {loading && <p className="muted users-status">Loading...</p>}
          {error && <p className="message message-error users-status">{error}</p>}

          {!loading && !error && (
            <div className="table-scroll">
              <table className="data-table data-table-fill">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "sys_id"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button type="button" className="th-sort" onClick={() => handleSort("sys_id")}>
                        Sys ID
                        {sortIndicator("sys_id")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "email"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button type="button" className="th-sort" onClick={() => handleSort("email")}>
                        Email
                        {sortIndicator("email")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "name"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button type="button" className="th-sort" onClick={() => handleSort("name")}>
                        Name
                        {sortIndicator("name")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "created_at"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button type="button" className="th-sort" onClick={() => handleSort("created_at")}>
                        Created
                        {sortIndicator("created_at")}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((row) => (
                    <tr key={row.sys_id}>
                      <td>
                        <Link
                          className="link-mono"
                          to={`/sys_user/sys_id=${encodeURIComponent(row.sys_id)}`}
                        >
                          {row.sys_id}
                        </Link>
                      </td>
                      <td>{row.email}</td>
                      <td>{row.name}</td>
                      <td>{row.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
