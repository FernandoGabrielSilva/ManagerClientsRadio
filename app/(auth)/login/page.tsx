import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string; reason?: string; error?: string }>;
}) {
  const sp = await searchParams;
  return (
    <main
      id="conteudo-principal"
      className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 px-4 py-10"
    >
      <LoginForm linkEmail={sp.link} reason={sp.reason} authError={sp.error} />
    </main>
  );
}
