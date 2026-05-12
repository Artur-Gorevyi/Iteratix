import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, parseResponseJson } from "../api";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, name: name || undefined })
      });

      const data = await parseResponseJson(response);

      if (!response.ok) {
        throw new Error(data.message || "Registration failed");
      }

      if (!data.token || !data.user) {
        throw new Error(data.message || "Invalid server response after registration");
      }

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));
      navigate("/sys_user_list.do/", { replace: true });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="layout">
      <section className="card">
        <h1>Create account</h1>
        <p className="subtitle">New users are stored with a unique sys_id.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Name (optional)</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="password">Password (min. 6 characters)</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            autoComplete="new-password"
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="hint">
          <Link to="/">Back to sign in</Link>
        </p>
        {message && <p className="message message-error">{message}</p>}
      </section>
    </main>
  );
}
