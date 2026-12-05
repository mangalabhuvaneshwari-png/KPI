import { UserRole } from '@prisma/client';

export type Permission =
  | 'users:read'
  | 'users:manage'
  | 'org:read'
  | 'settings:read'
  | 'settings:manage'
  | 'projects:read'
  | 'projects:create'
  | 'projects:update'
  | 'projects:delete'
  | 'tasks:read'
  | 'tasks:create'
  | 'tasks:update'
  | 'tasks:delete'
  | 'kpis:read'
  | 'kpis:configure'
  | 'alerts:read'
  | 'alerts:acknowledge'
  | 'audit:read';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  COMPANY_ADMIN: [
    'users:read',
    'users:manage',
    'org:read',
    'settings:read',
    'settings:manage',
    'projects:read',
    'projects:create',
    'projects:update',
    'projects:delete',
    'tasks:read',
    'tasks:create',
    'tasks:update',
    'tasks:delete',
    'kpis:read',
    'kpis:configure',
    'alerts:read',
    'alerts:acknowledge',
    'audit:read',
  ],
  PMO: [
    'users:read',
    'org:read',
    'settings:read',
    'projects:read',
    'tasks:read',
    'kpis:read',
    'alerts:read',
    'audit:read',
  ],
  PROJECT_MANAGER: [
    'users:read',
    'org:read',
    'settings:read',
    'projects:read',
    'tasks:read',
    'kpis:read',
    'alerts:read',
  ],
  TEAM_LEADER: [
    'users:read',
    'users:manage',
    'org:read',
    'settings:read',
    'projects:read',
    'projects:create',
    'projects:update',
    'tasks:read',
    'tasks:create',
    'tasks:update',
    'tasks:delete',
    'kpis:read',
    'kpis:configure',
    'alerts:read',
    'alerts:acknowledge',
  ],
  DEVELOPER: [
    'users:read',
    'users:manage',
    'org:read',
    'settings:read',
    'projects:read',
    'projects:create',
    'projects:update',
    'tasks:read',
    'tasks:create',
    'tasks:update',
    'kpis:read',
    'alerts:read',
  ],
  EXECUTIVE: [
    'org:read',
    'settings:read',
    'projects:read',
    'tasks:read',
    'kpis:read',
    'alerts:read',
    'audit:read',
  ],
};

export function hasPermissions(role: UserRole, required: Permission[]): boolean {
  const granted = ROLE_PERMISSIONS[role] ?? [];
  return required.every((p) => granted.includes(p));
}
