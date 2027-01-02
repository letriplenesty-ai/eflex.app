import { redirect } from 'next/navigation'

/** Ancienne adresse : l'utilisation fait partie de la page Abonnement. */
export default function UsagePage() {
  redirect('/dashboard/abonnement')
}
