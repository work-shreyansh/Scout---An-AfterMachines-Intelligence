import { signIn } from "@/lib/supabase/actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <section className="auth-shell">
      <h1>Sign in</h1>
      <p className="muted">Continue to Scout.</p>
      {params.error ? <p className="notice error" role="alert">{params.error}</p> : null}
      <form className="auth-form" action={signIn}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button type="submit">Sign in</button>
      </form>
    </section>
  );
}
