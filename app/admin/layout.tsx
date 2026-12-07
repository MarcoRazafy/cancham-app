import { CoquilleAdmin } from "@/components/admin/CoquilleAdmin";
import { FenetreInstallation } from "@/components/Application";
import { BulleSupport } from "@/components/support/BulleSupport";
import { getMemberStats, getUnreadTotal } from "@/lib/queries";
import { getNotifications } from "@/lib/notifications";
import { getCurrentUser } from "@/lib/session";
import { navAdminPour } from "@/lib/nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser("admin");
  const [stats, unread, notifications] = await Promise.all([
    getMemberStats(),
    getUnreadTotal(user.id),
    getNotifications("admin", null, user.id),
  ]);

  const aTraiter = stats.total - stats.aJour;

  return (
    <CoquilleAdmin
      user={user}
      nav={navAdminPour(user)}
      badges={{ "/admin/membres": aTraiter, "/admin/messagerie": unread }}
      notifications={notifications}
    >
      {children}
      <BulleSupport espace="admin" prenom={user.nom.split(" ")[0]} />
      <FenetreInstallation />
    </CoquilleAdmin>
  );
}
