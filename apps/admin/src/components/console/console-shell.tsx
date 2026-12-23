'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AppWindow,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Plug,
  QrCode,
  RefreshCw,
  ScrollText,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { ConsoleSection } from '@/components/console/overview-view';
import {
  api,
  ApiError,
  type AdminFederationProvidersResponse,
  type AdminOAuthGrant,
  type AdminPrincipal,
  type AuditEvent,
  type JwksDocument,
  type McpOverviewResponse,
  type OAuthClient,
  type OidcDiscoveryMetadata,
  type PasskeyCredential,
  type PrincipalProfile,
  type ReadinessStatus,
  type SecurityPolicy,
  type SessionItem,
  type SigningKey,
  type TotpStatus,
} from '@/lib/api';

function ViewLoadingFallback() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

const OverviewView = dynamic(
  () =>
    import('@/components/console/overview-view').then((m) => m.OverviewView),
  { ssr: false, loading: ViewLoadingFallback },
);
const PrincipalsView = dynamic(
  () =>
    import('@/components/console/principals-view').then(
      (m) => m.PrincipalsView,
    ),
  { ssr: false, loading: ViewLoadingFallback },
);
const ClientsView = dynamic(
  () =>
    import('@/components/console/clients-view').then((m) => m.ClientsView),
  { ssr: false, loading: ViewLoadingFallback },
);
const GrantsView = dynamic(
  () => import('@/components/console/grants-view').then((m) => m.GrantsView),
  { ssr: false, loading: ViewLoadingFallback },
);
const SigningKeysView = dynamic(
  () =>
    import('@/components/console/signing-keys-view').then(
      (m) => m.SigningKeysView,
    ),
  { ssr: false, loading: ViewLoadingFallback },
);
const AuditEventsView = dynamic(
  () =>
    import('@/components/console/audit-events-view').then(
      (m) => m.AuditEventsView,
    ),
  { ssr: false, loading: ViewLoadingFallback },
);
const McpView = dynamic(
  () => import('@/components/console/mcp-view').then((m) => m.McpView),
  { ssr: false, loading: ViewLoadingFallback },
);
const SecurityView = dynamic(
  () =>
    import('@/components/console/security-view').then((m) => m.SecurityView),
  { ssr: false, loading: ViewLoadingFallback },
);

interface ConsoleShellProps {
  profile: PrincipalProfile;
  onSignedOut: () => Promise<void>;
}

const NAV_CONFIG: Array<{
  id: ConsoleSection;
  key:
    | 'overview'
    | 'principals'
    | 'clients'
    | 'grants'
    | 'signingKeys'
    | 'mcp'
    | 'audit'
    | 'security';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', key: 'overview', icon: LayoutDashboard },
  { id: 'principals', key: 'principals', icon: Users },
  { id: 'clients', key: 'clients', icon: AppWindow },
  { id: 'grants', key: 'grants', icon: Link2 },
  { id: 'signing-keys', key: 'signingKeys', icon: KeyRound },
  { id: 'mcp', key: 'mcp', icon: Plug },
  { id: 'audit', key: 'audit', icon: ScrollText },
  { id: 'security', key: 'security', icon: Shield },
];

export function ConsoleShell({ profile, onSignedOut }: ConsoleShellProps) {
  const { t, dir } = useI18n();
  const tRef = React.useRef(t);
  tRef.current = t;

  const [section, setSection] = React.useState<ConsoleSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [auditLimit, setAuditLimit] = React.useState(50);

  const [principals, setPrincipals] = React.useState<AdminPrincipal[]>([]);
  const [clients, setClients] = React.useState<OAuthClient[]>([]);
  const [grants, setGrants] = React.useState<AdminOAuthGrant[]>([]);
  const [signingKeys, setSigningKeys] = React.useState<SigningKey[]>([]);
  const [auditEvents, setAuditEvents] = React.useState<AuditEvent[]>([]);
  const [sessions, setSessions] = React.useState<SessionItem[]>([]);
  const [totpStatus, setTotpStatus] = React.useState<TotpStatus | null>(null);
  const [passkeys, setPasskeys] = React.useState<PasskeyCredential[]>([]);
  const [securityPolicy, setSecurityPolicy] =
    React.useState<SecurityPolicy | null>(null);
  const [federationConfig, setFederationConfig] =
    React.useState<AdminFederationProvidersResponse | null>(null);
  const [mcpOverview, setMcpOverview] =
    React.useState<McpOverviewResponse | null>(null);
  const [readiness, setReadiness] = React.useState<ReadinessStatus | null>(null);
  const [discovery, setDiscovery] =
    React.useState<OidcDiscoveryMetadata | null>(null);
  const [jwks, setJwks] = React.useState<JwksDocument | null>(null);
  const [jwksError, setJwksError] = React.useState<string | null>(null);

  const loadConsoleData = React.useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [
          principalsRes,
          clientsRes,
          grantsRes,
          keysRes,
          auditRes,
          sessionsRes,
          totpRes,
          passkeysRes,
          policyRes,
          federationRes,
          mcpRes,
          discoveryRes,
          readinessRes,
        ] = await Promise.all([
          api.listPrincipals(100),
          api.listClients(),
          api.listAdminGrants(100),
          api.listSigningKeys(),
          api.listAuditEvents(auditLimit),
          api.listSessions(),
          api.getTotpStatus(),
          api.listPasskeys(),
          api.getSecurityPolicy(),
          api.listAdminFederationProviders().catch(() => null),
          api.getMcpOverview().catch(() => null),
          api.getDiscoveryMetadata(),
          api.getReadiness().catch(() => null),
        ]);

        setPrincipals(principalsRes.principals);
        setClients(clientsRes.clients);
        setGrants(grantsRes.grants);
        setSigningKeys(keysRes.keys);
        setAuditEvents(auditRes.events);
        setSessions(sessionsRes.sessions);
        setTotpStatus(totpRes);
        setPasskeys(passkeysRes);
        setSecurityPolicy(policyRes);
        setFederationConfig(federationRes);
        setMcpOverview(mcpRes);
        setDiscovery(discoveryRes);
        setReadiness(readinessRes);

        try {
          const jwksRes = await api.getJwks();
          setJwks(jwksRes);
          setJwksError(null);
        } catch (jwksErr) {
          setJwks(null);
          setJwksError(
            jwksErr instanceof ApiError
              ? jwksErr.message
              : tRef.current.signingKeys.jwksUnavailable,
          );
        }
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          toast.error(tRef.current.common.sessionExpired);
          await onSignedOut();
          return;
        }
        toast.error(
          error instanceof ApiError
            ? error.message
            : tRef.current.common.loadingFailed,
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [auditLimit, onSignedOut],
  );

  React.useEffect(() => {
    void loadConsoleData(false);
  }, [loadConsoleData]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await api.logout();
      toast.success(t.common.signedOut);
      await onSignedOut();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.signOutFailed,
      );
    } finally {
      setSigningOut(false);
    }
  }

  function handleSelectSection(next: ConsoleSection) {
    setSection(next);
    setMobileNavOpen(false);
  }

  const navItems = NAV_CONFIG.map((item) => ({
    ...item,
    label: t.nav[item.key].label,
    description: t.nav[item.key].description,
  }));

  const activeNav = navItems.find((item) => item.id === section) ?? navItems[0];
  const userLabel = profile.displayName || profile.email || t.brand.administratorFallback;
  const userInitial = userLabel.trim().charAt(0).toUpperCase() || 'A';

  function renderNavContent() {
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-14 items-center gap-2.5 px-4">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
            <ShieldCheck className="size-4" />
          </div>
          <span className="font-heading text-[15px] font-semibold tracking-tight whitespace-nowrap text-sidebar-foreground">
            {t.brand.shortName}
          </span>
        </div>

        <nav
          className="flex-1 space-y-0.5 px-3 py-2"
          aria-label={t.brand.navigationTitle}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === section;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={
                    active
                      ? 'flex h-9 w-full items-center gap-2.5 rounded-lg bg-black/[0.06] px-3 text-start text-[13.5px] font-medium whitespace-nowrap shrink-0 text-foreground transition-colors duration-150 dark:bg-white/[0.08] dark:text-white'
                      : 'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-start text-[13.5px] font-normal whitespace-nowrap shrink-0 text-muted-foreground transition-colors duration-150 hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.05]'
                  }
                >
                  <Icon
                    className={
                      active
                        ? 'size-4 shrink-0 text-foreground dark:text-white'
                        : 'size-4 shrink-0 text-muted-foreground/80'
                    }
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="mt-auto space-y-3 p-3.5 pt-2">
          <div className="flex items-center gap-2.5 rounded-lg px-1.5 py-1">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-sidebar-foreground">
                {profile.displayName || t.brand.administratorFallback}
              </div>
              <div
                dir="ltr"
                className="truncate text-start text-xs text-muted-foreground"
              >
                {profile.email ?? profile.principalId}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/account"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary whitespace-nowrap dark:bg-transparent"
            >
              <UserCheck className="size-3.5 shrink-0" />
              <span className="truncate">{t.pages.account.title}</span>
            </Link>
            <Link
              href="/qr-approve"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary whitespace-nowrap dark:bg-transparent"
            >
              <QrCode className="size-3.5 shrink-0" />
              <span className="truncate">{t.clients.qrButton}</span>
            </Link>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOut className="size-3.5" />
            <span>{signingOut ? t.common.signingOut : t.common.signOut}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[252px] shrink-0 border-e border-sidebar-border bg-sidebar lg:block">
        <div className="sticky top-0 h-screen">{renderNavContent()}</div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side={dir === 'rtl' ? 'right' : 'left'} className="w-[260px] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{t.brand.navigationTitle}</SheetTitle>
            <SheetDescription>{t.brand.navigationDescription}</SheetDescription>
          </SheetHeader>
          {renderNavContent()}
        </SheetContent>
      </Sheet>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/90 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="lg:hidden shrink-0"
              aria-label={t.brand.openMenuAria}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="hidden sm:inline">{t.brand.consoleCrumb}</span>
                <span className="hidden sm:inline">/</span>
                <span className="truncate font-heading text-sm font-semibold text-foreground">
                  {activeNav.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground"
              disabled={refreshing || loading}
              onClick={() => loadConsoleData(true)}
            >
              <RefreshCw
                className={
                  refreshing ? 'size-3.5 animate-spin' : 'size-3.5'
                }
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <LocaleToggle />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-24 sm:px-8 lg:pb-10">
          <div className="mb-8">
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              {activeNav.label}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {activeNav.description}
            </p>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {section === 'overview' && (
                <OverviewView
                  loading={loading}
                  principals={principals}
                  clients={clients}
                  signingKeys={signingKeys}
                  auditEvents={auditEvents}
                  discovery={discovery}
                  readiness={readiness}
                  onNavigate={setSection}
                />
              )}
              {section === 'principals' && (
                <PrincipalsView
                  loading={loading}
                  principals={principals}
                  currentPrincipalId={profile.principalId}
                  onRefresh={() => loadConsoleData(true)}
                />
              )}
              {section === 'clients' && (
                <ClientsView
                  loading={loading}
                  clients={clients}
                  onRefresh={() => loadConsoleData(true)}
                />
              )}
              {section === 'grants' && (
                <GrantsView
                  loading={loading}
                  grants={grants}
                  onRefresh={() => loadConsoleData(true)}
                />
              )}
              {section === 'signing-keys' && (
                <SigningKeysView
                  loading={loading}
                  signingKeys={signingKeys}
                  discovery={discovery}
                  jwks={jwks}
                  jwksError={jwksError}
                  onRefresh={() => loadConsoleData(true)}
                />
              )}
              {section === 'mcp' && (
                <McpView
                  loading={loading}
                  overview={mcpOverview}
                  principals={principals}
                  currentPrincipalId={profile.principalId}
                  onRefresh={() => loadConsoleData(true)}
                />
              )}
              {section === 'audit' && (
                <AuditEventsView
                  loading={loading}
                  events={auditEvents}
                  limit={auditLimit}
                  onChangeLimit={setAuditLimit}
                />
              )}
              {section === 'security' && (
                <SecurityView
                  profile={profile}
                  loading={loading}
                  sessions={sessions}
                  totpStatus={totpStatus}
                  passkeys={passkeys}
                  securityPolicy={securityPolicy}
                  federationConfig={federationConfig}
                  onRefresh={() => loadConsoleData(true)}
                  onSignedOut={onSignedOut}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Sticky Mobile Bottom Tab Bar */}
        <nav
          aria-label={t.brand.navigationTitle}
          className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center border-t border-border bg-background/95 backdrop-blur-md lg:hidden"
        >
          {(['overview', 'principals', 'clients', 'security'] as const).map(
            (id) => {
              const navItem = navItems.find((item) => item.id === id);
              if (!navItem) return null;
              const Icon = navItem.icon;
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSection(id)}
                  className={
                    active
                      ? 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold whitespace-nowrap shrink-0 text-foreground'
                      : 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground'
                  }
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="max-w-full truncate">{navItem.label}</span>
                </button>
              );
            },
          )}
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className={
              section === 'grants' ||
              section === 'signing-keys' ||
              section === 'mcp' ||
              section === 'audit'
                ? 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold whitespace-nowrap shrink-0 text-foreground'
                : 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground'
            }
          >
            <Menu className="size-4 shrink-0" />
            <span>{t.common.more}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
