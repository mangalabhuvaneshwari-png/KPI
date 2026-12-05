import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_DB_CONNECT = 'true';
process.env.SESSION_SECRET = 'test-session-secret-64-chars';
process.env.LOGIN_THROTTLE_LIMIT = '100';
process.env.CORS_ORIGIN = 'http://localhost:5174';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { ThrottlerGuard } = require('@nestjs/throttler');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { AppModule } = require('../dist/app.module');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PrismaService } = require('../dist/prisma/prisma.service');

const VALID_ORIGIN = 'http://localhost:5174';

function createInMemoryPrisma(hashes: Record<string, string>) {
  const users: any[] = [
    { id: 'u-admin', organizationId: 'org-1', email: 'admin@org1.com', name: 'Admin', passwordHash: hashes.default, role: 'COMPANY_ADMIN', title: 'Admin', isActive: true, lastLoginAt: null },
    { id: 'u-pmo', organizationId: 'org-1', email: 'pmo@org1.com', name: 'PMO', passwordHash: hashes.default, role: 'PMO', title: 'PMO', isActive: true, lastLoginAt: null },
    { id: 'u-pm', organizationId: 'org-1', email: 'pm@org1.com', name: 'PM', passwordHash: hashes.default, role: 'PROJECT_MANAGER', title: 'PM', isActive: true, lastLoginAt: null },
    { id: 'u-tl', organizationId: 'org-1', email: 'tl@org1.com', name: 'Team Lead', passwordHash: hashes.default, role: 'TEAM_LEADER', title: 'TL', isActive: true, lastLoginAt: null },
    { id: 'u-dev', organizationId: 'org-1', email: 'dev@org1.com', name: 'Developer', passwordHash: hashes.default, role: 'DEVELOPER', title: 'Dev', isActive: true, lastLoginAt: null },
    { id: 'u-exec', organizationId: 'org-1', email: 'exec@org1.com', name: 'Executive', passwordHash: hashes.default, role: 'EXECUTIVE', title: 'Exec', isActive: true, lastLoginAt: null },
    { id: 'u-disabled', organizationId: 'org-1', email: 'disabled@org1.com', name: 'Disabled', passwordHash: hashes.default, role: 'DEVELOPER', title: 'Dev', isActive: false, lastLoginAt: null },
    { id: 'u-org2', organizationId: 'org-2', email: 'admin@org2.com', name: 'Org2 Admin', passwordHash: hashes.default, role: 'COMPANY_ADMIN', title: 'Admin', isActive: true, lastLoginAt: null },
  ];
  const sessions: any[] = [];
  const projects: any[] = [];
  const auditLogs: any[] = [];
  let dbDown = false;
  let throwP1001OnFindMany = false;

  const db: any = {
    $connect: async () => {},
    $disconnect: async () => {},
    $queryRaw: async () => {
      if (dbDown) throw new Error('Connection terminated unexpectedly');
      return [{ '?column?': 1 }];
    },
    _setDbDown: (val: boolean) => {
      dbDown = val;
    },
    _setThrowP1001: (val: boolean) => {
      throwP1001OnFindMany = val;
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(db),
    user: {
      findUnique: async ({ where }: any) => {
        const u = users.find((x) => (where.email ? x.email === where.email : x.id === where.id));
        return u ? { ...u } : null;
      },
      findFirst: async ({ where }: any) => {
        const u = users.find((x) => x.id === where.id && x.organizationId === where.organizationId);
        return u ? { ...u } : null;
      },
      findMany: async ({ where }: any) =>
        users.filter((u) => u.organizationId === where.organizationId).map((u) => ({ ...u })),
      update: async ({ where, data }: any) => {
        const u = users.find((x) => x.id === where.id);
        Object.assign(u, data);
        return { ...u };
      },
    },
    session: {
      create: async ({ data }: any) => {
        const s = { id: `sess-${sessions.length + 1}`, revokedAt: null, createdAt: new Date(), ...data };
        sessions.push(s);
        return s;
      },
      findUnique: async ({ where, include }: any) => {
        const s = sessions.find((x) => x.tokenHash === where.tokenHash);
        if (!s) return null;
        return include?.user ? { ...s, user: users.find((u) => u.id === s.userId) } : s;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        sessions.forEach((s) => {
          if (s.id === where.id && s.userId === where.userId && s.revokedAt === null) {
            Object.assign(s, data);
            count++;
          }
        });
        return { count };
      },
      _expireAll: () => {
        sessions.forEach((s) => {
          s.expiresAt = new Date(Date.now() - 10000);
        });
      },
    },
    project: {
      findMany: async ({ where }: any) => {
        if (throwP1001OnFindMany) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Can not reach database server at postgresql://projectkpi_app:supersecret@localhost:5432',
            { code: 'P1001', clientVersion: '5.22.0' }
          );
        }
        return projects.filter((p) => p.organizationId === where.organizationId).map((p) => ({ ...p }));
      },
      findFirst: async ({ where }: any) => {
        const p = projects.find((x) => x.id === where.id && x.organizationId === where.organizationId);
        return p ? { ...p } : null;
      },
      create: async ({ data }: any) => {
        const p = { id: `proj-${projects.length + 1}`, actualCost: 0, ...data };
        projects.push(p);
        return { ...p };
      },
      update: async ({ where, data }: any) => {
        const p = projects.find((x) => x.id === where.id);
        Object.assign(p, data);
        return { ...p };
      },
      delete: async ({ where }: any) => {
        const idx = projects.findIndex((x) => x.id === where.id);
        const [removed] = projects.splice(idx, 1);
        return removed;
      },
    },
    kpiConfig: {
      findMany: async () => [],
      findUnique: async () => null,
      upsert: async ({ create }: any) => ({ id: 'cfg-1', ...create }),
    },
    auditLog: {
      create: async ({ data }: any) => {
        const log = { id: `audit-${auditLogs.length + 1}`, createdAt: new Date(), ...data };
        auditLogs.push(log);
        return log;
      },
      findMany: async ({ where }: any) =>
        auditLogs.filter((l) => l.organizationId === where.organizationId),
    },
  };

  return db;
}

describe('Phase 2B Security Hardening, CSRF, Health & RBAC Tests', () => {
  let app: INestApplication;
  let prismaMock: ReturnType<typeof createInMemoryPrisma>;

  async function loginAs(email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({ email, password: 'StrongPassword123!' })
      .expect(200);
    return res.headers['set-cookie'];
  }

  beforeAll(async () => {
    const defaultHash = await argon2.hash('StrongPassword123!', { type: argon2.argon2id });
    prismaMock = createInMemoryPrisma({ default: defaultHash });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects state-changing requests with missing or mismatched Origin/Referer (CSRF protection) and accepts valid Origin/Referer', async () => {
    // Missing Origin and Referer -> 403
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@org1.com', password: 'StrongPassword123!' })
      .expect(403);

    // Mismatched Origin -> 403
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', 'https://attacker.example')
      .send({ email: 'admin@org1.com', password: 'StrongPassword123!' })
      .expect(403);

    // Valid Referer when Origin is omitted -> 200
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Referer', `${VALID_ORIGIN}/login`)
      .send({ email: 'admin@org1.com', password: 'StrongPassword123!' })
      .expect(200);
  });

  it('reports health status 200 when PostgreSQL is up, 503 when down, and recovers to 200', async () => {
    const okRes = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(okRes.body.status).toBe('ok');
    expect(okRes.body.database).toBe('connected');

    prismaMock._setDbDown(true);
    const downRes = await request(app.getHttpServer()).get('/api/health').expect(503);
    expect(downRes.body.database).toBe('disconnected');

    prismaMock._setDbDown(false);
    const recoveredRes = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(recoveredRes.body.database).toBe('connected');
  });

  it('returns sanitized 503 on Prisma connectivity failure without leaking credentials or URLs', async () => {
    const adminCookie = await loginAs('admin@org1.com');
    prismaMock._setThrowP1001(true);

    const res = await request(app.getHttpServer())
      .get('/api/projects')
      .set('Cookie', adminCookie)
      .expect(503);

    const bodyText = JSON.stringify(res.body);
    expect(res.body.message).toBe('Database service temporarily unavailable');
    expect(bodyText).not.toContain('postgresql://');
    expect(bodyText).not.toContain('supersecret');

    prismaMock._setThrowP1001(false);
  });

  it('blocks unauthenticated requests, invalid passwords, and disabled accounts', async () => {
    await request(app.getHttpServer()).get('/api/projects').expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({ email: 'admin@org1.com', password: 'WrongPassword!' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({ email: 'disabled@org1.com', password: 'StrongPassword123!' })
      .expect(401);
  });

  it('enforces RBAC across all 6 roles (COMPANY_ADMIN, PMO, PROJECT_MANAGER, TEAM_LEADER, DEVELOPER, EXECUTIVE)', async () => {
    const adminCookie = await loginAs('admin@org1.com');
    const pmoCookie = await loginAs('pmo@org1.com');
    const pmCookie = await loginAs('pm@org1.com');
    const tlCookie = await loginAs('tl@org1.com');
    const devCookie = await loginAs('dev@org1.com');
    const execCookie = await loginAs('exec@org1.com');

    // View-only roles (PROJECT_MANAGER, PMO, EXECUTIVE) must be blocked (403) on all write endpoints
    await request(app.getHttpServer()).post('/api/users').set('Origin', VALID_ORIGIN).set('Cookie', pmoCookie).send({}).expect(403);
    await request(app.getHttpServer()).post('/api/users').set('Origin', VALID_ORIGIN).set('Cookie', pmCookie).send({}).expect(403);
    await request(app.getHttpServer()).put('/api/settings').set('Origin', VALID_ORIGIN).set('Cookie', pmCookie).send({}).expect(403);
    await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', pmCookie)
      .send({ code: 'PX-PM', name: 'Blocked PM', managerId: 'u-pm', startDate: '2026-11-01', endDate: '2026-12-31', budget: 1000 })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', execCookie)
      .send({ code: 'PX-EX', name: 'Blocked Exec', managerId: 'u-pm', startDate: '2026-11-01', endDate: '2026-12-31', budget: 1000 })
      .expect(403);

    // TEAM_LEADER and DEVELOPER (Employee) can create and update projects
    const tlProj = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', tlCookie)
      .send({ code: 'P-TL', name: 'Team Lead Alpha', managerId: 'u-pm', startDate: '2026-11-01', endDate: '2026-12-31', budget: 250000 })
      .expect(201);

    const devProj = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', devCookie)
      .send({ code: 'P-DEV', name: 'Employee Beta', managerId: 'u-pm', startDate: '2026-11-01', endDate: '2026-12-31', budget: 150000 })
      .expect(201);

    const projId = tlProj.body.id;

    await request(app.getHttpServer())
      .patch(`/api/projects/${projId}`)
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', tlCookie)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/projects/${devProj.body.id}`)
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', devCookie)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);

    // PROJECT_MANAGER and EXECUTIVE can READ projects, but cannot PATCH or DELETE
    await request(app.getHttpServer()).get('/api/projects').set('Cookie', pmCookie).expect(200);
    await request(app.getHttpServer()).get('/api/projects').set('Cookie', execCookie).expect(200);
    await request(app.getHttpServer())
      .patch(`/api/projects/${projId}`)
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', pmCookie)
      .send({ status: 'COMPLETED' })
      .expect(403);
    await request(app.getHttpServer()).delete(`/api/projects/${projId}`).set('Origin', VALID_ORIGIN).set('Cookie', pmCookie).expect(403);
    await request(app.getHttpServer())
      .post('/api/tasks')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', pmCookie)
      .send({ projectId: projId, name: 'Blocked Task', startDate: '2026-11-01', dueDate: '2026-11-20' })
      .expect(403);

    await request(app.getHttpServer()).get('/api/audit-logs').set('Cookie', execCookie).expect(200);
    await request(app.getHttpServer()).get('/api/audit-logs').set('Cookie', pmoCookie).expect(200);
    await request(app.getHttpServer()).get('/api/audit-logs').set('Cookie', pmCookie).expect(403);
    await request(app.getHttpServer()).get('/api/audit-logs').set('Cookie', devCookie).expect(403);

    await request(app.getHttpServer())
      .put('/api/kpis/configs/1')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', devCookie)
      .send({ target: 90, reportingPeriod: 'MONTHLY' })
      .expect(403);
    await request(app.getHttpServer())
      .put('/api/kpis/configs/1')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', pmCookie)
      .send({ target: 90, reportingPeriod: 'MONTHLY' })
      .expect(403);
    await request(app.getHttpServer())
      .put('/api/kpis/configs/1')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', tlCookie)
      .send({ target: 90, reportingPeriod: 'MONTHLY' })
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/kpis/configs/1')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ target: 90, reportingPeriod: 'MONTHLY' })
      .expect(200);
  });

  it('enforces organization-level data isolation', async () => {
    const org1Admin = await loginAs('admin@org1.com');
    const org2Admin = await loginAs('admin@org2.com');

    const created = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', org1Admin)
      .send({ code: 'P-ISO', name: 'Org1 Secret', managerId: 'u-admin', startDate: '2026-11-01', endDate: '2026-12-31', budget: 100000 })
      .expect(201);

    await request(app.getHttpServer()).get(`/api/projects/${created.body.id}`).set('Cookie', org2Admin).expect(404);
    await request(app.getHttpServer()).patch(`/api/projects/${created.body.id}`).set('Origin', VALID_ORIGIN).set('Cookie', org2Admin).send({ budget: 1 }).expect(404);
    await request(app.getHttpServer()).delete(`/api/projects/${created.body.id}`).set('Origin', VALID_ORIGIN).set('Cookie', org2Admin).expect(404);
  });

  it('records immutable audit logs for budget updates, role changes, and deletions without leaking secrets', async () => {
    const adminCookie = await loginAs('admin@org1.com');

    const proj = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ code: 'P-AUD', name: 'Audit Test', managerId: 'u-admin', startDate: '2026-11-01', endDate: '2026-12-31', budget: 100000 })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/projects/${proj.body.id}`)
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ budget: 150000 })
      .expect(200);

    await request(app.getHttpServer())
      .patch('/api/users/u-dev')
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ role: 'TEAM_LEADER' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/projects/${proj.body.id}`)
      .set('Origin', VALID_ORIGIN)
      .set('Cookie', adminCookie)
      .expect(200);

    const logsRes = await request(app.getHttpServer())
      .get('/api/audit-logs')
      .set('Cookie', adminCookie)
      .expect(200);

    const logs = logsRes.body as any[];
    expect(logs.some((l) => l.entityType === 'Project' && l.action === 'UPDATE' && l.previousValues?.budget === 100000 && l.updatedValues?.budget === 150000)).toBe(true);
    expect(logs.some((l) => l.entityType === 'User' && l.action === 'ROLE_CHANGE' && l.previousValues?.role === 'DEVELOPER' && l.updatedValues?.role === 'TEAM_LEADER')).toBe(true);
    expect(logs.some((l) => l.entityType === 'Project' && l.action === 'DELETE' && l.entityId === proj.body.id)).toBe(true);

    const serialized = JSON.stringify(logs);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('tokenHash');

    await request(app.getHttpServer()).patch(`/api/audit-logs/${logs[0].id}`).set('Origin', VALID_ORIGIN).set('Cookie', adminCookie).send({}).expect(404);
    await request(app.getHttpServer()).delete(`/api/audit-logs/${logs[0].id}`).set('Origin', VALID_ORIGIN).set('Cookie', adminCookie).send({}).expect(404);
  });

  it('rejects expired and revoked sessions', async () => {
    const cookie = await loginAs('admin@org1.com');
    await request(app.getHttpServer()).post('/api/auth/logout').set('Origin', VALID_ORIGIN).set('Cookie', cookie).expect(200);
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie).expect(401);

    const freshCookie = await loginAs('admin@org1.com');
    prismaMock.session._expireAll();
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', freshCookie).expect(401);
  });
});
