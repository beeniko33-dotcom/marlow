import { FormEvent, useState } from "react";
import { signIn, signUp, requestPasswordRecovery, updateRecoveredPassword, useAuth } from "../lib/auth";

type Mode = "signin" | "signup" | "forgot" | "recovery";

export function AuthPage() {
  const recovery = useAuth((s) => s.recovery);\n  const configurationError = useAuth((s) => s.error);
  const [mode, setMode] = useState<Mode>(recovery ? "recovery" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const activeMode: Mode = recovery ? "recovery" : mode;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      if (activeMode === "signup") {
        const result = await signUp(email, password, displayName);
        setMessage(result.needsEmailConfirmation
          ? "Your account was created. Check your email to confirm it, then return here to sign in."
          : "Your Marlow account is ready.");
      } else if (activeMode === "signin") {
        await signIn(email, password);
      } else if (activeMode === "forgot") {
        await requestPasswordRecovery(email);
        setMessage("If that address is registered, a password recovery link is on its way.");
      } else {
        await updateRecoveredPassword(password);
        setMessage("Password updated. You can continue using Marlow.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="brand auth-brand">Marlow</div>
        <p className="tiny muted" style={{ letterSpacing: ".16em", textTransform: "uppercase" }}>A quiet room for short things worth keeping</p>\n        {configurationError ? <p role="alert" className="auth-error">{configurationError}</p> : null}
        <h1 className="serif">{activeMode === "signup" ? "Make a little room." : activeMode === "forgot" ? "Find your way back." : activeMode === "recovery" ? "Choose a new password." : "Welcome back."}</h1>
        <p className="muted">{activeMode === "signup" ? "Create your own identity and join the room." : activeMode === "forgot" ? "We'll send a secure recovery link if the account exists." : activeMode === "recovery" ? "Set a new password for your Marlow account." : "Sign in to your own Marlow account."}</p>
        <form onSubmit={submit} className="auth-form">
          {activeMode === "signup" ? <label>Name<input autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={60} /></label> : null}
          {activeMode !== "recovery" ? <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label> : null}
          {activeMode !== "forgot" ? <label>{activeMode === "recovery" ? "New password" : "Password"}<input type="password" autoComplete={activeMode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} /></label> : null}
          {error ? <p role="alert" className="auth-error">{error}</p> : null}
          {message ? <p role="status" className="auth-message">{message}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Please wait…" : activeMode === "signup" ? "Create account" : activeMode === "forgot" ? "Send recovery link" : activeMode === "recovery" ? "Update password" : "Sign in"}</button>
        </form>
        {!recovery ? (
          <div className="auth-links">
            {activeMode === "signin" ? <>
              <button type="button" onClick={() => { setMode("forgot"); setMessage(""); setError(""); }}>Forgot password?</button>
              <button type="button" onClick={() => { setMode("signup"); setMessage(""); setError(""); }}>Create an account</button>
            </> : <button type="button" onClick={() => { setMode("signin"); setMessage(""); setError(""); }}>Back to sign in</button>}
          </div>
        ) : null}
        <p className="tiny muted" style={{ marginTop: 28 }}>Your account and social activity are private to your authenticated identity.</p>
      </section>
    </main>
  );
}
