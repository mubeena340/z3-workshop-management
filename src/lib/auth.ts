import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from './prisma';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'z3-automobile-workshop-super-secret-key-2026'
);

export const SESSION_COOKIE = 'z3_session';

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  workshopId: string | null;
  branchId: string | null;
  roles: string[];
  permissions: string[]; // format: "module:action"
}

export async function signSessionToken(payload: SessionUser): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(SECRET_KEY);
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload as unknown as SessionUser;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function hasPermission(
  session: SessionUser | null,
  module: string,
  action: string
): boolean {
  if (!session) return false;
  if (session.roles.includes('SUPER_ADMIN')) return true;
  return session.permissions.includes(`${module}:${action}`);
}

export function hasAnyRole(session: SessionUser | null, roles: string[]): boolean {
  if (!session) return false;
  return session.roles.some((r) => roles.includes(r));
}

export async function logAudit(params: {
  workshopId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId: string;
  details?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        workshopId: params.workshopId ?? null,
        userId: params.userId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        details: params.details ?? null,
      },
    });
  } catch (err) {
    console.error('Audit log failed:', err);
  }
}
