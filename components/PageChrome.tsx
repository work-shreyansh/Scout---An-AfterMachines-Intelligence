import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/supabase/actions";
import { requireUser } from "@/lib/supabase/data";

export async function PageChrome({ title, children }: { title: string; children: React.ReactNode }) {
  const { user, missingEnv } = await requireUser();
  if (!missingEnv && !user) redirect("/login");

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          {missingEnv ? <p className="muted">Supabase public env missing. Showing empty local shell.</p> : null}
        </div>
        <form action={signOut}>
          {user ? <button type="submit">Sign out</button> : <Link href="/login">Sign in</Link>}
        </form>
      </div>
      {children}
    </>
  );
}
