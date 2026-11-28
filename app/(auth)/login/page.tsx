import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string; reason?: string }>;
}) {
  const sp = await searchParams;
  return (
    <main id="conteudo-principal" className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-primary/10">
      <LoginForm linkEmail={sp.link} reason={sp.reason} />
    </main>
  );
}
