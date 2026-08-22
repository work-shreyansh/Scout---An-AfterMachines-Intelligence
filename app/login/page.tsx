import { signIn } from "@/lib/supabase/actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <div className="panel" style={{ maxWidth: 460 }}>
      <h1>Sign in</h1>
      <p className="muted">Internal Sales Radar dashboard.</p>
      {params.error ? <p className="badge rejected">{params.error}</p> : null}
      <form className="form" action={signIn}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button type="submit">Sign in</button>
      </form>
    </div>
  );
}
