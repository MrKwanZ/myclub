"use client";

import { ChoiceMenu } from "@/components/ChoiceMenu";
import { NotificationCentre } from "@/components/NotificationCentre";
import { ShellSkeleton } from "@/components/PageSkeletons";
import { PlayerStatusMenu } from "@/components/PlayerStatusMenu";
import { api } from "@/lib/api";
import { notifySignedOut, notifySignOutFailed } from "@/lib/notify";
import { CompactLayoutProvider, useCompactLayoutValue } from "@/lib/useCompactLayout";
import { useSession } from "@/lib/session";
import { dashboardGreeting, managesClub, roleLabel, userInitials } from "@myclub/shared";
import {
  Calendar,
  ChartNoAxesCombined,
  CreditCard,
  FileUser,
  Gauge,
  LogOut,
  Menu,
  Package,
  RectangleCircle,
  Shield,
} from "lucide-react";
import { Avatar, Button, Description, Drawer, Label, Typography } from "@heroui/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const managerLinks = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/roster", label: "Roster", icon: FileUser },
  { href: "/calendar", label: "Events", icon: Calendar },
  { href: "/lineup", label: "Lineup", icon: RectangleCircle },
  { href: "/finance", label: "Finance", icon: CreditCard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/stats", label: "Stats", icon: ChartNoAxesCombined },
] as const;

const playerLinks = [
  { href: "/play", label: "Dashboard", icon: Gauge },
  { href: "/play/calendar", label: "Matches", icon: Calendar },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const compact = useCompactLayoutValue();
  const playerPath = pathname.startsWith("/play");
  const adminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const manages = managesClub(session.role);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutHovered, setSignOutHovered] = useState(false);
  const [adminLogoUrl, setAdminLogoUrl] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [barScrolled, setBarScrolled] = useState(false);

  async function onSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    try {
      session.signOut();
      notifySignedOut();
    } catch {
      notifySignOutFailed();
      setSigningOut(false);
    }
  }

  useEffect(() => {
    if (!session.isAdmin || !session.token || !session.clubId) {
      setAdminLogoUrl("");
      return;
    }
    const token = session.token;
    const clubId = session.clubId;
    let cancelled = false;
    api
      .club(token, clubId)
      .then((result) => {
        if (!cancelled) setAdminLogoUrl(result.club.logoUrl);
      })
      .catch(() => {
        if (!cancelled) setAdminLogoUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [session.isAdmin, session.token, session.clubId]);

  useEffect(() => {
    if (session.status === "loading") return;
    if (session.status === "anon") {
      router.replace("/login");
      return;
    }
    if (session.role === "player" && !playerPath) {
      router.replace("/play");
      return;
    }
    if (manages && playerPath) {
      router.replace("/dashboard");
      return;
    }
    if (adminPath && !session.isAdmin) router.replace(session.role === "player" ? "/play" : "/dashboard");
  }, [session.status, session.role, session.isAdmin, playerPath, adminPath, manages, router]);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname, session.clubId]);

  useEffect(() => {
    if (!compact) {
      setBarScrolled(false);
      return;
    }
    const onScroll = () => setBarScrolled(window.scrollY > 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [compact, pathname]);

  if (session.status !== "in" || compact === null) {
    return <ShellSkeleton />;
  }

  const mismatch =
    (session.role === "player" && !playerPath) ||
    (manages && playerPath) ||
    (adminPath && !session.isAdmin);
  if (mismatch) {
    return <ShellSkeleton />;
  }

  const clubs = session.user
    ? session.isAdmin
      ? session.user.clubs
      : session.user.memberships.map((item) => item.club)
    : [];
  const currentClub = clubs.find((club) => club.id === session.clubId);
  const logoUrl = session.isAdmin ? adminLogoUrl : currentClub?.logoUrl;
  const showClubMenu = session.isAdmin ? clubs.length > 0 : clubs.length > 1;
  const links = session.role === "player" ? playerLinks : managerLinks;

  function go(href: string) {
    setNavOpen(false);
    router.push(href);
  }

  const logo = (
    <div className="brand" data-testid="club-logo">
      {logoUrl ? (
        <img className="club-logo" src={logoUrl} alt={`${currentClub?.name ?? "Club"} logo`} />
      ) : (
        <span className="club-logo club-logo-empty">Logo</span>
      )}
    </div>
  );

  const clubSwitcher = showClubMenu ? (
    <div className="field club-switch" data-testid="club-switcher">
      <span>Club</span>
      <ChoiceMenu
        label="Club"
        value={session.clubId ?? ""}
        options={clubs.map((club) => ({
          id: club.id,
          label: club.name,
        }))}
        onChange={session.setClubId}
      />
    </div>
  ) : null;

  const drawerNavClass = compact ? " nav--drawer" : "";

  const featureNav = (
    <nav className={`nav${drawerNavClass}`} aria-label="Club">
      {session.role
        ? links.map((link) => {
            const NavIcon = "icon" in link ? link.icon : null;
            return (
            <Button
              key={link.href}
              variant="ghost"
              className={pathname === link.href ? "nav-current" : undefined}
              onPress={() => go(link.href)}
            >
              {NavIcon ? <NavIcon size={16} /> : null}
              {link.label}
            </Button>
            );
          })
        : null}
    </nav>
  );

  const accountProfileLink =
    manages && session.user ? (
      <Button
        className={pathname === "/account" ? "account-link nav-current" : "account-link"}
        data-testid="account-link"
        variant="ghost"
        onPress={() => go("/account")}
      >
        <Avatar size="sm">
          {session.user.avatarUrl ? <Avatar.Image alt="" src={session.user.avatarUrl} /> : null}
          <Avatar.Fallback>{userInitials(session.user.name)}</Avatar.Fallback>
        </Avatar>
        <span className="account-link-copy">
          <Label>{session.user.name}</Label>
          <Description>{roleLabel(session.role ?? "")}</Description>
        </span>
      </Button>
    ) : null;

  const adminPanelLink = session.isAdmin ? (
    <Button
      className={pathname === "/admin" ? "nav-current" : undefined}
      data-testid="admin-panel-link"
      variant="ghost"
      onPress={() => go("/admin")}
    >
      <Shield size={16} />
      Admin Panel
    </Button>
  ) : null;

  const signOutButton = (
    <Button
      className="sign-out"
      variant={signOutHovered ? "danger-soft" : "ghost"}
      onMouseEnter={() => setSignOutHovered(true)}
      onMouseLeave={() => setSignOutHovered(false)}
      onPress={() => void onSignOut()}
    >
      <LogOut size={16} />
      {signingOut ? "Signing out…" : "Sign Out"}
    </Button>
  );

  const accountNav = (
    <nav className="nav" aria-label="Account">
      {accountProfileLink}
      {adminPanelLink}
      {signOutButton}
    </nav>
  );

  const drawerAccountNav = (
    <nav className="nav nav--drawer" aria-label="Account">
      {adminPanelLink}
      {signOutButton}
    </nav>
  );

  return (
    <CompactLayoutProvider compact={compact}>
      <div className="shell" data-compact={compact ? "true" : "false"}>
        {compact ? (
          <header className="mobile-bar" data-scrolled={barScrolled ? "true" : "false"} data-testid="mobile-bar">
            <div className="mobile-bar-start">
              <Button
                aria-label="Open menu"
                data-testid="nav-menu"
                isIconOnly
                variant="ghost"
                onPress={() => setNavOpen(true)}
              >
                <Menu size={18} />
              </Button>
              <Typography
                className="mobile-bar-greeting"
                data-testid="mobile-greeting"
                title={dashboardGreeting(session.user?.name ?? "")}
                truncate
                type="h2"
              >
                {dashboardGreeting(session.user?.name ?? "")}
              </Typography>
            </div>
            <NotificationCentre />
          </header>
        ) : (
          <aside className="sidebar">
            {logo}
            {clubSwitcher}
            {featureNav}
            <div className="spacer" />
            {accountNav}
          </aside>
        )}
        {compact ? (
          <Drawer.Backdrop isOpen={navOpen} onOpenChange={setNavOpen}>
            <Drawer.Content placement="left">
              <Drawer.Dialog aria-label="Navigation" className="nav-drawer">
                <Drawer.CloseTrigger aria-label="Close menu" />
                <Drawer.Body className="nav-drawer-body">
                  <div className="nav-drawer-brand">{logo}</div>
                  {accountProfileLink}
                  {clubSwitcher}
                  {featureNav}
                  <div className="spacer" />
                  {drawerAccountNav}
                </Drawer.Body>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        ) : null}
        <main className="main" key={session.clubId ?? "none"}>
          {children}
        </main>
        {session.role === "player" ? <PlayerStatusMenu /> : null}
      </div>
    </CompactLayoutProvider>
  );
}
