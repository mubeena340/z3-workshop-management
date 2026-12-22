import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || (!hasPermission(session, 'users', 'view') && !hasPermission(session, 'audit_logs', 'view'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [users, roles, branches, auditLogs, stageLogs] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        skillCategory: true,
        isActive: true,
        branch: { select: { name: true } },
        userRoles: { include: { role: { select: { name: true, displayName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.role.findMany({
      include: { _count: { select: { rolePermissions: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.branch.findMany({ include: { workshop: { select: { name: true } } } }),
    prisma.auditLog.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    prisma.jobStageLog.findMany({
      where: { changedById: { not: null } },
      include: { changedBy: { select: { id: true, name: true, email: true } } },
    }),
  ]);

  const accountabilityMap = new Map<string, { name: string; email: string; stagesCompleted: number }>();
  for (const log of stageLogs) {
    if (!log.changedBy) continue;
    const existing = accountabilityMap.get(log.changedBy.id) || {
      name: log.changedBy.name,
      email: log.changedBy.email,
      stagesCompleted: 0,
    };
    existing.stagesCompleted += 1;
    accountabilityMap.set(log.changedBy.id, existing);
  }

  return NextResponse.json({
    users,
    roles,
    branches,
    auditLogs,
    stageAccountability: Array.from(accountabilityMap.values()).sort(
      (a, b) => b.stagesCompleted - a.stagesCompleted
    ),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'users', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { name, email, password, roleName, branchId, skillCategory } = await req.json();
  if (!name || !email || !password || !roleName) {
    return NextResponse.json({ error: 'Missing required user fields' }, { status: 400 });
  }

  if (roleName === 'SUPER_ADMIN' && !session.roles.includes('SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Cannot grant SUPER_ADMIN privilege' }, { status: 403 });
  }

  const role = await prisma.role.findUnique({ where: { name: roleName } });
  if (!role) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      workshopId: session.workshopId,
      branchId: branchId || session.branchId,
      name,
      email: String(email).trim().toLowerCase(),
      passwordHash,
      skillCategory: skillCategory || null,
      userRoles: { create: { roleId: role.id } },
    },
  });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'CREATE_USER',
    entity: 'User',
    entityId: user.id,
    details: `Created user ${user.email} with role ${roleName}`,
  });

  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'users', 'manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();

  if (body.userId && body.name) {
    const updatedUser = await prisma.user.update({
      where: { id: body.userId },
      data: { name: String(body.name).trim() },
      select: { id: true, name: true, email: true },
    });
    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'RENAME_USER',
      entity: 'User',
      entityId: body.userId,
      details: `Updated user name to "${updatedUser.name}"`,
    });
    return NextResponse.json({ user: updatedUser });
  }

  const { roleId, displayName, description } = body;
  if (!roleId || !displayName) {
    return NextResponse.json({ error: 'roleId and displayName are required' }, { status: 400 });
  }

  const updatedRole = await prisma.role.update({
    where: { id: roleId },
    data: { displayName, ...(description !== undefined ? { description } : {}) },
  });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'RENAME_ROLE',
    entity: 'Role',
    entityId: roleId,
    details: `Renamed role ${updatedRole.name} to "${displayName}"`,
  });

  return NextResponse.json({ role: updatedRole });
}
