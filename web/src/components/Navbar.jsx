import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function Navbar() {
  const navigate = useNavigate();
  const [label, setLabel] = useState("");

  useEffect(() => {
    const raw = sessionStorage.getItem("user");
    if (!raw) {
      setLabel("");
      return;
    }
    try {
      const user = JSON.parse(raw);
      setLabel(user.name || user.email || "");
    } catch {
      setLabel("");
    }
  }, []);

  function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    navigate("/", { replace: true });
  }

  return (
    <header className="navbar">
      <Link className="navbar-brand" to="/sys_user_list.do/">
        Iteratix
      </Link>
      <div className="navbar-right">
        {label ? <span className="navbar-user">{label}</span> : null}
        <button type="button" className="navbar-logout" onClick={logout}>
          Log out
        </button>
      </div>
    </header>
  );
}
