import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import { getSession } from '@/lib/session'
import { canManageBilling, canManageProjects, resolveOrganization } from '@/lib/organizations'
import { loadDashboard } from '@/lib/dashboard-data'
import { prisma } from '@/lib/prisma'
import { billingSummary } from '@/lib/billing'
import { computeNextSteps } from '@/lib/next-steps'
import { LiveRefresh } from '@/components/live-refresh'
import { ActivityFeed, AttentionList, OverviewCard, RecentPreviews } from '@/components/dashboard/overview'
import { DashboardOnboarding } from '@/components/dashboard/onboarding'
import { NextStepsCard } from '@/components/dashboard/next-steps-card'
import { LinkButton } from '@/components/link-button'
import { ProjectsExplorer } from '@/components/dashboard/projects-explorer'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Projets' }
export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const session = await getSession()
  if (!session?.user) redirect('/login')
  const org = await resolveOrganization(session)
  if (!org) redirect('/dashboard/organization')

  const canManage = canManageProjects(org.role)
  const billing = canManageBilling(org.role)
    ? await billingSummary(org.organizationId).catch(() => null)
    : null

  const quota = billing ? { used: billing.usage.apps, limit: billing.limits.projects } : null
  const [data, organization, memberCount, envCount, verifiedDomainCount, liveDeployCount] = await Promise.all([
    loadDashboard(org.organizationId, new Date(), { quota }),
    prisma.organization.findUnique({ where: { id: org.organizationId }, select: { name: true } }),
    prisma.member.count({ where: { organizationId: org.organizationId } }),
    prisma.envVar.count({ where: { project: { organizationId: org.organizationId } } }),
    prisma.projectDomain.count({ where: { project: { organizationId: org.organizationId }, verifiedAt: { not: null } } }),
    prisma.deployment.count({ where: { project: { organizationId: org.organizationId }, status: 'live' } }),
  ])
  const organizationName = organization?.name ?? 'cette organisation'
  const hasProjects = data.summary.total > 0
  const hasAttention = data.attention.length > 0

  const hasVerifiedDomain = verifiedDomainCount > 0 || data.projects.some((p) => p.tlsValid === true && p.domain)
  const nextSteps = hasProjects
    ? computeNextSteps({
        hasVerifiedDomain,
        hasEnvVars: envCount > 0,
        memberCount,
        hasSuccessfulDeploy: liveDeployCount > 0,
        canManage,
      })
    : []

  return (
    <div className="space-y-6">
      {/* Temps réel : toute création ou changement de statut recharge ces données côté serveur. */}
      {/* 1,5 s : un déploiement enchaîne une dizaine de changements d'état ; chaque rafraîchissement relance
          les requêtes du tableau de bord, donc on regroupe les rafales plus largement que le défaut (0,4 s). */}
      <LiveRefresh
        types={['project.created', 'project.updated', 'project.deleted', 'project.transferred', 'deployment.created', 'deployment.status']}
        delayMs={1500}
      />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-balance">
            Projets
          </h1>
          <p className="text-sm text-muted-foreground">
            {!hasProjects
              ? `Aucun projet dans ${organizationName} pour l’instant.`
              : data.summary.needsAttention > 0
                ? `${data.summary.needsAttention} élément${data.summary.needsAttention > 1 ? 's demandent' : ' demande'} votre attention dans ${organizationName}.`
                : `Tout est en ordre dans ${organizationName}.`}
          </p>
        </div>
        {/* Sans projet, l'accueil de démarrage porte déjà l'action principale. */}
        {hasProjects && canManage && (
          <LinkButton href="/dashboard/new" variant="primary" className="shrink-0 gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nouveau projet
          </LinkButton>
        )}
      </header>

      {hasProjects ? (
        <>
          {/* Les projets occupent la place principale. Ordre du document (et du téléphone) : alertes, projets, puis
              repères ; sur grand écran, alertes et repères forment la colonne de gauche.
              `grid-cols-1` (= minmax(0, 1fr)) sous xl : sans définition de colonne, la piste implicite est `auto`
              et fait déborder la page sur téléphone et tablette. */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[18rem_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
            {hasAttention && (
              <div className="min-w-0 xl:col-start-1 xl:row-start-1">
                <AttentionList items={data.attention} canManage={canManage} />
              </div>
            )}
            <div className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
              <ProjectsExplorer
                projects={data.projects}
                canManage={canManage}
                initialSort={data.summary.needsAttention > 0 ? 'status' : 'recent'}
              />
            </div>
            <div className={cn('min-w-0 space-y-6 xl:col-start-1', hasAttention ? 'xl:row-start-2' : 'xl:row-span-2 xl:row-start-1')}>
              <OverviewCard data={data} />
              {nextSteps.length > 0 && <NextStepsCard steps={nextSteps} />}
              <RecentPreviews previews={data.previews} />
              <ActivityFeed items={data.activity} grouped limit={5} />
            </div>
          </div>
        </>
      ) : (
        <DashboardOnboarding organizationName={organizationName} canManage={canManage} />
      )}
    </div>
  )
}
