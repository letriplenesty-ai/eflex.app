'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { FolderKanban, LayoutGrid, List, Plus, Search, SearchX } from 'lucide-react'
import { ProjectCard } from '@/components/dashboard/project-card'
import { ProjectsTable } from '@/components/dashboard/projects-table'
import { EmptyPanel } from '@/components/dashboard/section'
import { LinkButton } from '@/components/link-button'
import { isSearchShortcut } from '@/lib/search-shortcut'
import {
  PROJECT_FILTERS,
  PROJECT_SORTS,
  PROJECT_SORT_HINTS,
  projectFilterCounts,
  selectProjects,
  type ProjectFilter,
  type ProjectSort,
} from '@/lib/project-explorer'
import type { DashboardProject } from '@/lib/dashboard-data'
import { cn } from '@/lib/utils'

type View = 'grid' | 'list'

const VIEW_KEY = 'eflex.projects.view'

const countLabel = (n: number) => `${n} projet${n > 1 ? 's' : ''}`

export function ProjectsExplorer({
  projects,
  canManage,
  initialSort = 'recent',
}: {
  projects: DashboardProject[]
  /** Adapte l'état vide : créer un projet exige un rôle gestionnaire (owner/admin). */
  canManage: boolean
  /** « À regarder d’abord » quand des projets demandent une action. */
  initialSort?: ProjectSort
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ProjectFilter>('all')
  const [sort, setSort] = useState<ProjectSort>(initialSort)
  const [view, setView] = useState<View>('grid')
  const searchId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const sortId = useId()
  const filterId = useId()

  // Préférence d'affichage propre à ce navigateur (jamais indispensable).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY)
      if (saved === 'grid' || saved === 'list') setView(saved)
    } catch { /* stockage indisponible */ }
  }, [])
  // Raccourci « / » : place le curseur dans la recherche (jamais pendant une saisie).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSearchShortcut(event)) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const chooseView = (v: View) => {
    setView(v)
    try { localStorage.setItem(VIEW_KEY, v) } catch { /* stockage indisponible */ }
  }

  const counts = useMemo(() => projectFilterCounts(projects), [projects])
  const visible = useMemo(
    () => selectProjects(projects, { query, filter, sort }),
    [projects, query, filter, sort],
  )
  const filtered = query.trim() !== '' || filter !== 'all'

  return (
    <section aria-labelledby="projects-title" className="flex flex-col gap-3">
      <h2 id="projects-title" className="sr-only">Liste des projets</h2>

      {/* Une seule ligne d'outils : chercher, filtrer, trier, changer de vue. */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 lg:flex-1">
          <label htmlFor={searchId} className="sr-only">Rechercher un projet</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id={searchId}
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un projet…"
            aria-keyshortcuts="/"
            className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-9 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:h-11"
          />
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 hidden h-5 -translate-y-1/2 items-center rounded-md border border-border bg-muted px-1.5 font-mono text-xs text-muted-foreground [@media(pointer:fine)]:inline-flex"
          >
            /
          </kbd>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={filterId} className="sr-only">Filtrer par statut</label>
          <select
            id={filterId}
            value={filter}
            onChange={(e) => setFilter(e.target.value as ProjectFilter)}
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex-none [@media(pointer:coarse)]:h-11"
          >
            {PROJECT_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>{item.label} ({counts[item.id]})</option>
            ))}
          </select>
          <label htmlFor={sortId} className="sr-only">Trier les projets</label>
          <select
            id={sortId}
            value={sort}
            onChange={(e) => setSort(e.target.value as ProjectSort)}
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex-none [@media(pointer:coarse)]:h-11"
          >
            {PROJECT_SORTS.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
          <div role="group" aria-label="Affichage" className="flex rounded-lg border border-input bg-card p-0.5">
            {([['grid', LayoutGrid, 'Grille'], ['list', List, 'Tableau']] as const).map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => chooseView(value)}
                className={cn('flex h-8 w-8 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11', view === value ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <p role="status" aria-live="polite" className={filtered ? 'text-xs text-muted-foreground' : 'sr-only'}>
        <span className="tabular-nums">
          {filtered ? `${countLabel(visible.length)} sur ${projects.length}` : countLabel(visible.length)}
        </span>
        {' · '}
        {PROJECT_SORT_HINTS[sort]}
      </p>

      {projects.length === 0 ? (
        <EmptyPanel
          icon={FolderKanban}
          title="Aucun projet pour l’instant"
          description={
            canManage
              ? 'Importez un dépôt GitHub : EFLEX reconnaît la stack, construit l’application et la publie avec son adresse.'
              : 'Un propriétaire ou un administrateur de l’organisation peut importer le premier dépôt.'
          }
          action={
            canManage ? (
              <LinkButton href="/dashboard/new" className="gap-2 text-sm font-semibold">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Importer un dépôt
              </LinkButton>
            ) : undefined
          }
        />
      ) : visible.length === 0 ? (
        <EmptyPanel
          icon={SearchX}
          title="Aucun projet ne correspond"
          description="Essayez un autre mot-clé, ou affichez tous les statuts."
          action={
            <button
              type="button"
              onClick={() => { setQuery(''); setFilter('all') }}
              className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Effacer la recherche et les filtres
            </button>
          }
        />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visible.map((project) => <ProjectCard key={project.id} project={project} />)}
        </div>
      ) : (
        <ProjectsTable projects={visible} />
      )}
    </section>
  )
}
