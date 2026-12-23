import { redirect } from "next/navigation";
import { AdminDashboard, isAdminSession, LogoutButton } from "@/features/admin";
import { getCategoriasNovedad, getNovedades } from "@/features/novedades";
import { getProjects } from "@/features/projects";

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  if (!(await isAdminSession())) {
    redirect("/admin/login");
  }

  const { seccion } = await searchParams;
  const [projects, novedades, categoriasNovedad] = await Promise.all([
    getProjects(),
    getNovedades(),
    getCategoriasNovedad(),
  ]);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Panel de control</h1>
        <LogoutButton />
      </header>
      <AdminDashboard
        initialTab={seccion === "novedades" ? "novedades" : "proyectos"}
        projects={projects}
        novedades={novedades}
        categoriasNovedad={categoriasNovedad}
      />
    </>
  );
}