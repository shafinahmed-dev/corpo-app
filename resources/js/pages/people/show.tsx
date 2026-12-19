import MemberProfileSummary, {
    type MemberProfilePayload,
} from '@/components/member-profile-summary';
import CorpoLayout from '@/layouts/corpo-layout';
import { formatRoleBadge } from '@/lib/role-badges';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    Building2,
    CalendarDays,
    Clock,
    Mail,
    MapPin,
    Settings,
    Shield,
    UserCheck,
    Users,
} from 'lucide-react';

interface PeopleShowProps {
    companyName: string;
    profile: MemberProfilePayload;
}

function badgeStyle(badge: string): string {
    if (badge === 'ORG_OWNER') return 'bg-[#141416] text-white';
    if (badge === 'HR_ADMIN') return 'bg-[#F0E14A] text-[#141416]';
    if (badge === 'EXECUTIVE') return 'bg-[#2563EB] text-white';
    return 'bg-white/85 text-[#141416] border border-white/80';
}

export default function PeopleShow({ companyName, profile }: PeopleShowProps) {
    const { member, is_self: isSelf, can_manage_member: canManage } = profile;

    return (
        <CorpoLayout activeNav="people" companyName={companyName}>
            <Head title={`${member.name} — Profile`} />

            {/* Back Navigation */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <Link
                    href="/people"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-2xs backdrop-blur-xl transition hover:bg-white"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>People & Org</span>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                    {isSelf && (
                        <Link
                            href="/settings/profile"
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-2xs transition hover:bg-white"
                        >
                            <Settings className="h-3.5 w-3.5" />
                            <span>Account Settings</span>
                        </Link>
                    )}
                    {canManage && (
                        <Link
                            href="/people"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-black/85"
                        >
                            <Shield className="h-3.5 w-3.5" />
                            <span>Manage Roles</span>
                        </Link>
                    )}
                </div>
            </div>

            {/* Profile Hero Card */}
            <section className="mb-6 overflow-hidden rounded-[30px] border border-white/75 bg-white/60 shadow-[0_12px_40px_rgba(20,20,22,0.06)] backdrop-blur-xl">
                <div className="p-5 sm:p-7">
                    {/* Avatar + Identity Row */}
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-[#141416] text-xl font-bold text-white shadow-lg sm:h-20 sm:w-20 sm:rounded-[24px] sm:text-2xl">
                                {member.initials}
                            </div>

                            <div className="pb-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-bold tracking-tight text-[#141416] sm:text-3xl">
                                        {member.name}
                                    </h1>
                                    {isSelf && (
                                        <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                            You
                                        </span>
                                    )}
                                </div>
                                <p className="mt-0.5 text-sm font-medium text-[#4D515E]">
                                    {member.job_title} • {companyName}
                                </p>
                            </div>
                        </div>

                        {member.tenure_label && (
                            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F0E14A] px-3.5 py-1.5 text-xs font-bold text-[#141416] shadow-2xs">
                                <Award className="h-3.5 w-3.5" />
                                <span>{member.tenure_label}</span>
                            </span>
                        )}
                    </div>

                    {/* Special Hats / Role Badges */}
                    {member.badges.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5">
                            {member.badges.map((badge) => (
                                <span
                                    key={badge}
                                    className={`rounded-full px-3 py-1 text-[10px] font-bold tracking-wide shadow-2xs ${badgeStyle(badge)}`}
                                >
                                    {formatRoleBadge(badge)}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Basic Workspace Info Grid (Public to all org members) */}
                    <div className="mt-6 grid grid-cols-1 gap-3 border-t border-neutral-200/70 pt-5 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex items-center gap-3 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-3">
                            <Mail className="h-4 w-4 shrink-0 text-[#2563EB]" />
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    Work Email
                                </p>
                                <a
                                    href={`mailto:${member.email}`}
                                    className="block truncate text-xs font-semibold text-[#141416] hover:underline"
                                >
                                    {member.email}
                                </a>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-3">
                            <Building2 className="h-4 w-4 shrink-0 text-[#4E92A6]" />
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    Department & Branch
                                </p>
                                <p className="truncate text-xs font-semibold text-[#141416]">
                                    {member.department}
                                    {member.branch ? ` • ${member.branch}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-3">
                            <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    Duty Schedule
                                </p>
                                <p className="truncate text-xs font-semibold text-[#141416]">
                                    {member.duty_schedule} ({member.duty_hours}h/day)
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-3">
                            <CalendarDays className="h-4 w-4 shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    Joined
                                </p>
                                <p className="truncate text-xs font-semibold text-[#141416]">
                                    {member.joined_formatted ?? 'Not set'}
                                    {member.branch_city ? ` • ${member.branch_city}` : ''}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Reporting Structure (Clickable Manager & Direct Reports) */}
                    {(member.manager || member.direct_reports.length > 0) && (
                        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                            {member.manager && (
                                <div className="rounded-2xl border border-white/75 bg-white/55 p-3.5">
                                    <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                        <UserCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                                        Reports To
                                    </p>
                                    <Link
                                        href={`/people/${member.manager.id}`}
                                        className="inline-flex items-center gap-2.5 rounded-full border border-white/80 bg-white/80 py-1.5 pr-4 pl-2 text-xs font-semibold text-[#141416] shadow-2xs transition hover:bg-white"
                                    >
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141416] text-[10px] font-bold text-white">
                                            {member.manager.name.slice(0, 2).toUpperCase()}
                                        </span>
                                        <span>
                                            {member.manager.name}{' '}
                                            <span className="font-normal text-[#646875]">
                                                • {member.manager.job_title}
                                            </span>
                                        </span>
                                    </Link>
                                </div>
                            )}

                            {member.direct_reports.length > 0 && (
                                <div className="rounded-2xl border border-white/75 bg-white/55 p-3.5">
                                    <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                        <Users className="h-3.5 w-3.5 text-[#4E92A6]" />
                                        Direct Reports ({member.direct_reports.length})
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {member.direct_reports.map((rep) => (
                                            <Link
                                                key={rep.id}
                                                href={`/people/${rep.id}`}
                                                className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/80 py-1 pr-3.5 pl-1.5 text-xs font-semibold text-[#141416] shadow-2xs transition hover:bg-white"
                                            >
                                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141416] text-[10px] font-bold text-white">
                                                    {rep.name.slice(0, 2).toUpperCase()}
                                                </span>
                                                <span>{rep.name}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </section>

            {/* Role-Scoped Operational Summary (Confidential to Self, Owner, HR, Direct Manager) */}
            <MemberProfileSummary profile={profile} />
        </CorpoLayout>
    );
}