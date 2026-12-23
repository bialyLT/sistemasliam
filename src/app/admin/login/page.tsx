import { redirect } from "next/navigation";
import { LoginForm, isAdminSession } from "@/features/admin";

export default async function AdminLoginPage() {
  if (await isAdminSession()) {
    redirect("/admin");
  }

  return (
    <div className="mx-auto w-full max-w-sm py-8">
      <h1 className="text-xl font-bold tracking-tight">Panel de control</h1>
      <p className="mt-1 text-sm text-zinc-300">
        Esta sección es solo para el administrador del sitio.
      </p>
      <div className="mt-6">
        <LoginForm />
      </div>
    </div>
  );
}