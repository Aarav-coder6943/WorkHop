import { requireSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import MapView from "@/components/MapView";

export const metadata = { title: "Map · WorkHop" };

export default async function MapPage() {
  const { shell, profile, user } = await requireSession();

  return (
    <AppShell active="map" user={shell} fullBleed>
      <MapView profile={profile} role={user.role} />
    </AppShell>
  );
}
