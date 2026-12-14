import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@/server/auth.server";
import { getMembershipByOrgSlug, getOrgLayers } from "@propsto/data/repos";
import { constServer } from "@propsto/constants/server";
import { cn } from "@propsto/ui/lib/utils";
import {
  Users,
  UsersRound,
  Settings,
  LayoutDashboard,
  ScrollText,
  Tags,
  LinkIcon,
  FileText,
  ShieldCheck,
  Gem,
  Layers,
  Box,
  BarChart3,
  MessagesSquare,
  Inbox,
} from "lucide-react";
import { OrgLogo } from "@/app/_components/org-logo";

interface AdminLayoutProps {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}

export default async function OrgAdminLayout({
  children,
  params,
}: AdminLayoutProps): Promise<React.ReactNode> {
  const { orgSlug } = await params;
  const session = await auth();

  if (!session?.user?.id) {
    return redirect(constServer.AUTH_URL);
  }

  // Do fresh DB lookup for membership to handle slug changes
  // (session cache may have stale org slug after URL change)
  const membershipResult = await getMembershipByOrgSlug(
    session.user.id,
    orgSlug,
  );

  // Check if user is member of this org
  if (!membershipResult.success || !membershipResult.data) {
    return notFound();
  }
  const membership = membershipResult.data;

  // Check if user has admin privileges (OWNER or ADMIN)
  if (membership.role !== "OWNER" && membership.role !== "ADMIN") {
    return redirect(`/org/${orgSlug}`);
  }

  const layers = await getOrgLayers(membership.organization.id);
  const conversationsOn = layers.success && layers.data.conversations;

  const navItems = [
    {
      href: `/org/${orgSlug}/admin`,
      label: "Overview",
      icon: LayoutDashboard,
    },
    {
      href: `/org/${orgSlug}/admin/members`,
      label: "Members",
      icon: Users,
    },
    {
      href: `/org/${orgSlug}/admin/groups`,
      label: "Groups",
      icon: UsersRound,
    },
    {
      href: `/org/${orgSlug}/admin/entities`,
      label: "Entities",
      icon: Box,
    },
    {
      href: `/org/${orgSlug}/admin/links`,
      label: "Links",
      icon: LinkIcon,
    },
    {
      href: `/org/${orgSlug}/admin/moderation`,
      label: "Moderation",
      icon: ShieldCheck,
    },
    {
      href: `/org/${orgSlug}/admin/feedback`,
      label: "Feedback",
      icon: Inbox,
    },
    {
      href: `/org/${orgSlug}/admin/reports`,
      label: "Reports",
      icon: BarChart3,
    },
    ...(conversationsOn
      ? [
          {
            href: `/org/${orgSlug}/admin/conversations`,
            label: "Conversations",
            icon: MessagesSquare,
          },
        ]
      : []),
    {
      href: `/org/${orgSlug}/admin/templates`,
      label: "Templates",
      icon: FileText,
    },
    {
      href: `/org/${orgSlug}/admin/categories`,
      label: "Categories",
      icon: Tags,
    },
    {
      href: `/org/${orgSlug}/admin/values`,
      label: "Values",
      icon: Gem,
    },
    {
      href: `/org/${orgSlug}/admin/levels`,
      label: "Levels",
      icon: Layers,
    },
    {
      href: `/org/${orgSlug}/admin/settings`,
      label: "Settings",
      icon: Settings,
    },
    {
      href: `/org/${orgSlug}/admin/audit`,
      label: "Audit Log",
      icon: ScrollText,
    },
  ];

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center gap-3">
        <OrgLogo
          name={membership.organization.name}
          hostedDomain={membership.organization.hostedDomain}
          className="size-10"
        />
        <div>
          <h1 className="text-2xl font-semibold">
            {membership.organization.name}
          </h1>
          <p className="text-sm text-muted-foreground">Organization Admin</p>
        </div>
      </div>

      <nav className="flex flex-wrap gap-2 border-b">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-transparent hover:border-primary/50 hover:text-primary transition-colors",
              "-mb-px",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="flex-1">{children}</div>
    </div>
  );
}
