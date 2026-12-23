"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ContentList, type ContentItem } from "@/features/admin/components/ContentList";
import { ConfirmDelete } from "@/features/admin/components/dialogs";
import { CheckIcon, CloseIcon } from "@/features/admin/components/icons";
import { NovedadEditor } from "@/features/admin/components/NovedadEditor";
import { ProjectEditor } from "@/features/admin/components/ProjectEditor";
import { iconButton } from "@/features/admin/components/styles";
import { removeStoredMedia } from "@/features/admin/services/media";
import { deleteNovedad } from "@/features/novedades/actions/novedadActions";
import type { Novedad } from "@/features/novedades/types";
import { deleteProject } from "@/features/projects/actions/projectActions";
import type { Project } from "@/features/projects/types";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "proyectos", label: "Proyectos" },
  { id: "novedades", label: "Novedades" },
] as const;

export type AdminTab = (typeof TABS)[number]["id"];

type AdminDashboardProps = {
  initialTab: AdminTab;
  projects: Project[];
  novedades: Novedad[];
  categoriasNovedad: string[];
};

type Notice = { message: string; href?: string };

function formatDate(date: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : date;
}

const projectItem = (project: Project): ContentItem => ({
  key: project.slug,
  title: project.title,
  meta: String(project.year),
  tags: project.tags,
  warning: project.video ? undefined : "Falta el video",
  media: project.video,
  viewHref: `/projects/${project.slug}`,
});

const novedadItem = (novedad: Novedad): ContentItem => ({
  key: novedad.id,
  title: novedad.title,
  meta: formatDate(novedad.date),
  tags: [novedad.category, novedad.source ?? ""].filter(Boolean),
  media: novedad.imageUrl ?? "",
  viewHref: `/novedades/${novedad.id}`,
});

export function AdminDashboard({
  initialTab,
  projects,
  novedades,
  categoriasNovedad,
}: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  // "new" es un alta; un objeto, el contenido que se edita.
  const [project, setProject] = useState<Project | "new" | null>(null);
  const [novedad, setNovedad] = useState<Novedad | "new" | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [deletingNovedad, setDeletingNovedad] = useState<Novedad | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const counts = { proyectos: projects.length, novedades: novedades.length };
  const sortedProjects = [...projects].sort(
    (a, b) => b.year - a.year || a.title.localeCompare(b.title, "es"),
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  function selectTab(next: AdminTab) {
    setTab(next);
    // Al recargar se vuelve a la misma sección.
    window.history.replaceState(null, "", `/admin?seccion=${next}`);
  }

  function finish(message: string, href?: string) {
    setProject(null);
    setNovedad(null);
    setDeletingProject(null);
    setDeletingNovedad(null);
    setNotice({ message, href });
    router.refresh();
  }

  async function remove(
    action: () => Promise<{ error?: string }>,
    cleanUp: () => Promise<void>,
    message: string,
  ): Promise<string | null> {
    try {
      const result = await action();
      if (result.error) return result.error;
    } catch {
      return "No se pudo eliminar. Revisá tu conexión y probá de nuevo.";
    }
    await cleanUp();
    finish(message);
    // La fila que tenía el foco ya no existe.
    requestAnimationFrame(() => document.getElementById(`tab-${tab}`)?.focus());
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Secciones del panel"
        className="flex gap-6 border-b border-white/[.12]"
      >
        {TABS.map(({ id, label }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => selectTab(id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const next = TABS[(index + 1) % TABS.length].id;
              selectTab(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
            className={cn(
              "-mb-px min-h-11 cursor-pointer rounded-t border-b-2 text-base font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-400",
              tab === id
                ? "border-blue-400 text-zinc-50"
                : "border-transparent text-zinc-300 hover:text-zinc-50",
            )}
          >
            {label}{" "}
            <span className="ml-1 text-sm font-normal tabular-nums text-zinc-300">
              {counts[id]}
            </span>
          </button>
        ))}
      </div>

      <section
        role="tabpanel"
        id="panel-proyectos"
        aria-labelledby="tab-proyectos"
        hidden={tab !== "proyectos"}
      >
        <ContentList
          items={sortedProjects.map(projectItem)}
          mediaKind="video"
          texts={{
            add: "Nuevo proyecto",
            search: "Buscar proyecto o etiqueta",
            empty: "Todavía no hay proyectos",
            emptyDetail: "Los que publiques aparecen en el inicio y en la sección Proyectos.",
          }}
          onAdd={() => setProject("new")}
          onEdit={(key) => setProject(projects.find((item) => item.slug === key) ?? null)}
          onDelete={(key) =>
            setDeletingProject(projects.find((item) => item.slug === key) ?? null)
          }
        />
      </section>

      <section
        role="tabpanel"
        id="panel-novedades"
        aria-labelledby="tab-novedades"
        hidden={tab !== "novedades"}
      >
        <ContentList
          items={novedades.map(novedadItem)}
          mediaKind="image"
          texts={{
            add: "Nueva novedad",
            search: "Buscar novedad o medio",
            empty: "Todavía no hay novedades",
            emptyDetail: "Publicaciones, prensa y comunicados que se ven en el inicio.",
          }}
          onAdd={() => setNovedad("new")}
          onEdit={(key) => setNovedad(novedades.find((item) => item.id === key) ?? null)}
          onDelete={(key) =>
            setDeletingNovedad(novedades.find((item) => item.id === key) ?? null)
          }
        />
      </section>

      {project ? (
        <ProjectEditor
          project={project === "new" ? null : project}
          projects={projects}
          onClose={() => setProject(null)}
          onSaved={(slug) => finish("Proyecto guardado.", `/projects/${slug}`)}
        />
      ) : null}
      {novedad ? (
        <NovedadEditor
          novedad={novedad === "new" ? null : novedad}
          novedades={novedades}
          categorias={categoriasNovedad}
          onClose={() => setNovedad(null)}
          onSaved={(id) => finish("Novedad guardada.", `/novedades/${id}`)}
        />
      ) : null}
      {deletingProject ? (
        <ConfirmDelete
          heading="¿Eliminar este proyecto?"
          name={deletingProject.title}
          detail="Se borra del sitio junto con su video. No se puede deshacer."
          onCancel={() => setDeletingProject(null)}
          onConfirm={() =>
            remove(
              () => deleteProject(deletingProject.slug),
              () => removeStoredMedia("video", deletingProject.video),
              "Proyecto eliminado.",
            )
          }
        />
      ) : null}
      {deletingNovedad ? (
        <ConfirmDelete
          heading="¿Eliminar esta novedad?"
          name={deletingNovedad.title}
          detail="Se borra del sitio junto con su imagen. No se puede deshacer."
          onCancel={() => setDeletingNovedad(null)}
          onConfirm={() =>
            remove(
              () => deleteNovedad(deletingNovedad.id),
              () => removeStoredMedia("image", deletingNovedad.imageUrl),
              "Novedad eliminada.",
            )
          }
        />
      ) : null}

      <p role="status" className="sr-only">
        {notice?.message}
      </p>
      {notice
        ? // En <body>: la animación de <main> impide fijar algo a la pantalla.
          createPortal(
            <div className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center">
              <div className="animate-fade-in pointer-events-auto flex items-center gap-3 rounded-full border border-white/[.16] bg-zinc-800 py-1 pl-4 pr-1 text-sm text-zinc-50 shadow-xl">
                <span className="text-emerald-300">
                  <CheckIcon />
                </span>
                <span>{notice.message}</span>
                {notice.href ? (
                  <a
                    href={notice.href}
                    target="_blank"
                    rel="noopener"
                    className="rounded py-2 font-medium text-blue-300 underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    Ver en el sitio
                  </a>
                ) : null}
                <button
                  type="button"
                  aria-label="Cerrar aviso"
                  onClick={() => setNotice(null)}
                  className={iconButton}
                >
                  <CloseIcon />
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
