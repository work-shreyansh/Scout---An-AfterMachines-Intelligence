import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/supabase/actions";
import { requireUser } from "@/lib/supabase/data";

export async function PageChrome({
  title,
  intro,
  children
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  const { user, missingEnv } = await requireUser();
  if (!missingEnv && !user) redirect("/login");

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          {intro ? <p className="page-intro">{intro}</p> : null}
          {missingEnv ? <p className="setup-note">Scout isn’t connected yet. Ask the technical founder to finish setup.</p> : null}
        </div>
        <form action={signOut} className="session-action">
          {user ? <button type="submit" className="button-quiet">Sign out</button> : <Link href="/login">Sign in</Link>}
        </form>
      </div>
      {children}
    </>
  );
}
