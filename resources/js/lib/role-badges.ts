const ROLE_BADGE_LABELS: Record<string, string> = {
    ORG_OWNER: 'Workspace Owner',
    HR_ADMIN: 'HR Admin',
    EXECUTIVE: 'Executive',
    ACCOUNTS: 'Accounts',
    OFFICE_ADMIN: 'Office Admin',
    TECH_HELPER: 'Tech Support',
    IT_LEAD: 'IT Lead',
};

export function formatRoleBadge(badge: string): string {
    return (
        ROLE_BADGE_LABELS[badge] ??
        badge
            .toLowerCase()
            .split('_')
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ')
    );
}
