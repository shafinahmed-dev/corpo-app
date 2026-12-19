import MagicSearchBar from '@/components/magic-search-bar';
import NotificationBell from '@/components/notification-bell';
import TeamChatModal from '@/components/team-chat-modal';
import { useAppearance } from '@/hooks/use-appearance';
import { Link, router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Briefcase,
    Calendar,
    FileText,
    Home,
    LifeBuoy,
    LogOut,
    MapPin,
    Megaphone,
    MessageCircle,
    Monitor,
    Moon,
    Receipt,
    Search,
    Settings,
    Sparkles,
    Sun,
    Users,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

type NavKey = 'home' | 'people' | 'leave' | 'services' | 'notices' | 'reports' | 'settings' | 'account';

interface CorpoLayoutProps {
    children: ReactNode;
    activeNav?: NavKey;
    activeSubTab?: string;
    companyName?: string;
}

type Organization = {
    id: number;
    name: string;
    slug: string;
    logo_url?: string | null;
};

type OrgMember = {
    id: number;
    job_title: string;
    joined_at?: string | null;
    badges: string[] | null;
    is_active: boolean;
};

type NotificationItem = {
    id: string;
    ref: string;
    category: 'Leave' | 'TA/DA' | 'Letter' | 'Help Desk' | 'Check-In' | 'Notice';
    title: string;
    subtitle: string;
    href: string;
    time: string;
    isActionRequired: boolean;
};

type SharedPageProps = {
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
        };
    };
    activeOrg?: Organization | null;
    activeMember?: OrgMember | null;
    notifications?: NotificationItem[];
    [key: string]: unknown;
};

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

const navItems: { key: NavKey; labelEn: string; labelBn: string; href: string | null }[] = [
    { key: 'home', labelEn: 'Home', labelBn: 'হোম', href: '/dashboard' },
    { key: 'people', labelEn: 'People & Org', labelBn: 'টিম ও অফিস', href: '/people' },
    { key: 'leave', labelEn: 'Leave', labelBn: 'ছুটি', href: '/leave' },
    { key: 'services', labelEn: 'Services', labelBn: 'সেবাসমূহ', href: '/services' },
    { key: 'notices', labelEn: 'Notices', labelBn: 'নোটিশ', href: '/notices' },
];

const dockActions: {
    icon: typeof Home;
    label: string;
    href?: string;
    navKey?: NavKey;
    subTab?: string;
}[] = [
    { icon: Search, label: 'Quick Search' },
    { icon: Home, label: 'Overview', href: '/dashboard', navKey: 'home' },
    { icon: Users, label: 'People & Org', href: '/people', navKey: 'people' },
    { icon: Calendar, label: 'Leave & Duty', href: '/leave', navKey: 'leave' },
    { icon: MapPin, label: 'Field Check-Ins', href: '/services?tab=checkins', navKey: 'services', subTab: 'checkins' },
    { icon: Receipt, label: 'TA/DA Claims', href: '/services?tab=expenses', navKey: 'services', subTab: 'expenses' },
    { icon: FileText, label: 'Official Letters', href: '/services?tab=letters', navKey: 'services', subTab: 'letters' },
    { icon: LifeBuoy, label: 'Help Desk & Speak Up', href: '/services?tab=tickets', navKey: 'services', subTab: 'tickets' },
    { icon: Megaphone, label: 'Notice Board', href: '/notices', navKey: 'notices' },
    { icon: BarChart3, label: 'Monthly Reports', href: '/reports', navKey: 'reports' },
    { icon: Settings, label: 'Workspace Settings', href: '/workspace/settings', navKey: 'settings' },
];

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function formatTenureShort(iso?: string | null): string | null {
    if (!iso) return null;
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return null;

    const start = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (start > today) {
        return `Starts ${String(d).padStart(2, '0')}/${MONTH_NAMES[m - 1]}/${y}`;
    }

    let years = today.getFullYear() - start.getFullYear();
    let months = today.getMonth() - start.getMonth();
    let days = today.getDate() - start.getDate();

    if (days < 0) {
        months -= 1;
        days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    }
    if (months < 0) {
        years -= 1;
        months += 12;
    }

    if (years === 0 && months === 0 && days === 0) return 'Joined today';
    if (years > 0 && months > 0) {
        return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} ${months === 1 ? 'mo' : 'mos'}`;
    }
    if (years > 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
    if (months > 0 && days > 0) {
        return `${months} ${months === 1 ? 'mo' : 'mos'} ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (months > 0) return `${months} ${months === 1 ? 'mo' : 'mos'}`;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export default function CorpoLayout({
    children,
    activeNav = 'home',
    activeSubTab,
    companyName = 'Corpo',
}: CorpoLayoutProps) {
    const page = usePage<SharedPageProps>();
    const { auth, activeOrg, activeMember, notifications = [] } = page.props;

    const { appearance, updateAppearance } = useAppearance();

    const user = auth?.user;
    const brandName = activeOrg?.name ?? companyName;
    const brandSub = activeOrg?.slug ? `@${activeOrg.slug}` : 'SME Operations';
    const tenureText = formatTenureShort(activeMember?.joined_at);

    const [menuOpen, setMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [chatUnread, setChatUnread] = useState(0);

    const openSearch = (next: boolean) => {
        if (next) {
            setChatOpen(false);
            setNotifOpen(false);
        }
        setSearchOpen(next);
    };

    const openChat = (next: boolean) => {
        if (next) {
            setSearchOpen(false);
            setNotifOpen(false);
        }
        setChatOpen(next);
    };

    const [notifOpen, setNotifOpen] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const rightControlsRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (
                rightControlsRef.current &&
                !rightControlsRef.current.contains(e.target as Node)
            ) {
                setMenuOpen(false);
                setNotifOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const showNotice = (message: string) => {
        setToast(message);
        window.setTimeout(() => {
            setToast((current) => (current === message ? null : current));
        }, 2400);
    };

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div className="corpo-canvas min-h-screen w-full overflow-x-clip text-[#141416] antialiased selection:bg-[#2563EB]/20">
            {/* Top Pill Navigation Bar */}
            <header className="sticky top-0 z-30 mx-auto max-w-[1440px] px-4 py-3.5 lg:px-8 print:hidden">
                <div className="flex flex-nowrap items-center justify-between gap-2">
                    {/* Left: Frosted Glass Workspace Pill */}
                    <Link
                        href="/dashboard"
                        className="flex shrink-0 items-center gap-2.5 rounded-full border border-white/75 bg-white/70 py-1 pr-3 pl-1.5 shadow-[0_2px_16px_rgba(20,20,22,0.06)] backdrop-blur-xl transition hover:bg-white/90 sm:pr-4"
                    >
                        <div className="corpo-logo-box flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#141416] text-white shadow-xs">
                            {activeOrg?.logo_url ? (
                                <img
                                    src={activeOrg.logo_url}
                                    alt={brandName}
                                    className="h-full w-full bg-white object-contain p-0.5"
                                />
                            ) : (
                                <Briefcase className="h-4 w-4" />
                            )}
                        </div>
                        <div className="leading-tight">
                            <span className="block max-w-[130px] truncate whitespace-nowrap text-xs font-bold tracking-tight text-[#141416] sm:max-w-[180px] lg:max-w-[230px] lg:text-sm">
                                {brandName}
                            </span>
                            <span className="hidden max-w-[130px] truncate whitespace-nowrap text-[10px] font-medium text-[#646875] sm:block sm:max-w-[180px] lg:max-w-[230px]">
                                {brandSub}
                            </span>
                        </div>
                    </Link>

                    {/* Center: Horizontal Navigation Pills */}
                    <nav className="hidden items-center gap-0.5 rounded-full border border-white/75 bg-white/70 p-1 shadow-[0_2px_16px_rgba(20,20,22,0.06)] backdrop-blur-xl md:flex lg:gap-1 lg:p-1.5">
                        {navItems.map((item) => {
                            const isActive = item.key === activeNav;
                            const label = item.labelEn;
                            const classes = isActive
                                ? 'whitespace-nowrap rounded-full bg-[#141416] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition lg:px-4 lg:py-2 lg:text-xs'
                                : 'whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-medium text-[#4D515E] transition hover:bg-white/80 hover:text-[#141416] lg:px-3.5 lg:py-2 lg:text-xs';

                            if (item.href) {
                                return (
                                    <Link key={item.key} href={item.href} className={classes}>
                                        {label}
                                    </Link>
                                );
                            }

                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() =>
                                        showNotice(
                                            `${item.labelEn} will be wired in our final milestone.`,
                                        )
                                    }
                                    className={classes}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Right: Notification & Account */}
                    <div
                        ref={rightControlsRef}
                        className="relative ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0 lg:gap-2"
                    >
                        <NotificationBell
                            open={notifOpen}
                            onOpenChange={(next) => {
                                if (next) {
                                    setMenuOpen(false);
                                    setSearchOpen(false);
                                    setChatOpen(false);
                                }
                                setNotifOpen(next);
                            }}
                            userId={user?.id}
                        />

                        <button
                            type="button"
                            onClick={() => {
                                setMenuOpen((prev) => {
                                    const next = !prev;
                                    if (next) setNotifOpen(false);
                                    return next;
                                });
                            }}
                            className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-white/75 bg-white/70 p-1 xl:py-1 xl:pr-3 xl:pl-1 shadow-[0_2px_16px_rgba(20,20,22,0.06)] backdrop-blur-xl transition hover:bg-white/90"
                        >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141416] text-xs font-bold text-white">
                                {getInitials(user?.name ?? 'U')}
                            </span>
                            <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[#141416] xl:block">
                                {user?.name ?? 'User'}
                            </span>
                        </button>

                        {/* User Dropdown */}
                        {menuOpen && (
                            <div className="absolute top-12 right-0 z-40 w-64 rounded-2xl border border-white/80 bg-white/95 p-3 shadow-xl backdrop-blur-xl">
                                <div className="mb-2 border-b border-neutral-200/70 pb-2.5">
                                    <p className="mb-1.5 px-2 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                        Theme
                                    </p>
                                    <div className="grid grid-cols-3 gap-1 rounded-full bg-neutral-100 p-1">
                                        {(
                                            [
                                                { value: 'light', label: 'Light', Icon: Sun },
                                                { value: 'dark', label: 'Dark', Icon: Moon },
                                                { value: 'system', label: 'Auto', Icon: Monitor },
                                            ] as const
                                        ).map(({ value, label, Icon }) => {
                                            const active = appearance === value;
                                            return (
                                                <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() => updateAppearance(value)}
                                                    className={`flex items-center justify-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition ${
                                                        active
                                                            ? 'bg-[#141416] text-white shadow-2xs'
                                                            : 'text-[#4D515E] hover:text-[#141416]'
                                                    }`}
                                                >
                                                    <Icon className="h-3 w-3" />
                                                    <span>{label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="border-b border-neutral-200/70 pb-2.5">
                                    <p className="truncate text-sm font-semibold text-[#141416]">
                                        {user?.name ?? 'Workspace User'}
                                    </p>
                                    <p className="truncate text-xs text-[#646875]">
                                        {user?.email ?? ''}
                                    </p>
                                    {tenureText && (
                                        <span className="mt-1.5 inline-block rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                            Tenure: {tenureText}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-col gap-1">
                                    <Link
                                        href="/settings/profile"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#141416] transition hover:bg-neutral-100"
                                    >
                                        <Settings className="h-3.5 w-3.5" />
                                        Account Settings
                                    </Link>
                                    <Link
                                        href="/reports"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#141416] transition hover:bg-neutral-100"
                                    >
                                        <BarChart3 className="h-4 w-4" />
                                        Monthly Reports
                                    </Link>
                                    <Link
                                        href="/workspace/settings"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#141416] transition hover:bg-neutral-100"
                                    >
                                        <Briefcase className="h-3.5 w-3.5" />
                                        Workspace Settings
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50"
                                    >
                                        <LogOut className="h-3.5 w-3.5" />
                                        Sign Out
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>


            </header>

            {/* Workspace Frame: Floating Dark Dock + Page Canvas */}
            <div className="mx-auto flex max-w-[1440px] items-start gap-5 px-4 pt-2 pb-24 lg:px-8">
                {/* Floating Left Dark Dock */}
                <aside className="sticky top-[88px] z-30 hidden shrink-0 self-start flex-col items-center gap-1.5 overflow-visible rounded-full bg-[#141416] px-2 py-2.5 text-white shadow-[0_14px_34px_rgba(20,20,22,0.22)] md:flex print:hidden">
                    {dockActions.map((action, index) => {
                        const Icon = action.icon;
                        const currentUrl = page.url;
                        const currentServiceTab =
                            activeSubTab ??
                            new URLSearchParams(currentUrl.split('?')[1] ?? '').get('tab') ??
                            'checkins';

                        const isActive = action.subTab
                            ? activeNav === action.navKey && currentServiceTab === action.subTab
                            : Boolean(action.navKey && activeNav === action.navKey);

                        if (action.href) {
                            return (
                                <Link
                                    key={action.label}
                                    href={action.href}
                                    aria-label={action.label}
                                    className={`group relative flex h-9 w-9 items-center justify-center rounded-full transition ${
                                        isActive
                                            ? 'bg-white text-[#141416]'
                                            : 'text-white/70 hover:bg-white/15 hover:text-white'
                                    }`}
                                >
                                    <Icon className="h-4 w-4" />
                                    <span className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-full bg-[#141416] px-3 py-1.5 text-[11px] font-semibold text-white opacity-0 shadow-lg ring-1 ring-white/15 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100">
                                        {action.label}
                                    </span>
                                </Link>
                            );
                        }

                        return (
                            <button
                                key={`${action.label}-${index}`}
                                type="button"
                                aria-label={action.label}
                                onClick={() => {
                                    if (action.label === 'Quick Search') {
                                        openSearch(true);
                                        return;
                                    }
                                    showNotice(`${action.label} is coming in the next build step.`);
                                }}
                                className="group relative flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white"
                            >
                                <Icon className="h-4 w-4" />
                                <span className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-full bg-[#141416] px-3 py-1.5 text-[11px] font-semibold text-white opacity-0 shadow-lg ring-1 ring-white/15 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100">
                                    {action.label}
                                </span>
                            </button>
                        );
                    })}
                </aside>

                {/* Main Content Area */}
                <main className="min-w-0 flex-1 pb-36 md:pb-24">{children}</main>
            </div>

            {/* Subtle Toast for Unbuilt Modules */}
            {toast && (
                <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-medium text-white shadow-lg">
                    {toast}
                </div>
            )}

            <MagicSearchBar
                open={searchOpen}
                onOpenChange={openSearch}
                userId={user?.id}
                showTrigger={false}
            />

            <TeamChatModal
                open={chatOpen}
                onOpenChange={openChat}
                onUnreadChange={setChatUnread}
            />

            {/* Unified Floating Bottom Frosted Dock: Search + Chat */}
            <div
                className={`fixed bottom-[82px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 transition-all duration-200 md:bottom-5 print:hidden ${
                    searchOpen || chatOpen
                        ? 'pointer-events-none translate-y-3 scale-95 opacity-0'
                        : 'translate-y-0 scale-100 opacity-100'
                }`}
            >
                <button
                    type="button"
                    onClick={() => openSearch(true)}
                    title="Search (Ctrl + K)"
                    aria-label="Open Search"
                    className="group flex h-11 items-center justify-center rounded-full border border-white/70 bg-white/35 px-5 text-[#141416] shadow-[0_10px_32px_rgba(20,20,22,0.12),inset_0_1px_1px_rgba(255,255,255,0.75)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/55 hover:shadow-[0_14px_38px_rgba(37,99,235,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]"
                >
                    <Sparkles className="h-4 w-4 text-[#141416] transition-transform duration-200 group-hover:scale-110"/>
                </button>

                <button
                    type="button"
                    onClick={() => openChat(true)}
                    title="Team Chat (Ctrl + J)"
                    aria-label="Open Team Chat"
                    className="group relative flex h-11 items-center justify-center rounded-full border border-white/70 bg-white/35 px-5 text-[#141416] shadow-[0_10px_32px_rgba(20,20,22,0.12),inset_0_1px_1px_rgba(255,255,255,0.75)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/55 hover:shadow-[0_14px_38px_rgba(37,99,235,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]"
                >
                    <MessageCircle className="h-4 w-4 text-[#141416] transition-transform duration-200 group-hover:scale-110"/>
                    {chatUnread > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
                            {chatUnread > 99 ? '99+' : chatUnread}
                        </span>
                    )}
                </button>
            </div>
            {/* Mobile Bottom Frosted Navigation Bar (< md) */}
            <nav
                aria-label="Mobile Navigation"
                className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full border border-white/80 bg-white/80 px-1.5 py-1.5 shadow-[0_12px_36px_rgba(20,20,22,0.14)] backdrop-blur-2xl backdrop-saturate-150 md:hidden print:hidden"
            >
                {(
                    [
                        { key: 'home', label: 'Home', href: '/dashboard', Icon: Home },
                        { key: 'people', label: 'People', href: '/people', Icon: Users },
                        { key: 'leave', label: 'Leave', href: '/leave', Icon: Calendar },
                        { key: 'services', label: 'Services', href: '/services', Icon: Briefcase },
                        { key: 'notices', label: 'Notices', href: '/notices', Icon: Megaphone },
                    ] as const
                ).map(({ key, label, href, Icon }) => {
                    const active = activeNav === key;
                    return (
                        <Link
                            key={key}
                            href={href}
                            className={`flex flex-col items-center justify-center gap-0.5 rounded-full px-2.5 py-1.5 text-[10px] font-semibold min-w-[56px] transition ${
                                active
                                    ? 'bg-[#141416] text-white shadow-xs'
                                    : 'text-[#4D515E] hover:text-[#141416]'
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            <span>{label}</span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    )};