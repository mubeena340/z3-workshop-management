import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasAnyRole, logAudit } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const mod = req.nextUrl.searchParams.get('module');
  const fields = await prisma.customField.findMany({
    where: { isActive: true, ...(mod ? { module: mod } : {}) },
    orderBy: { createdAt: 'asc' },
  });
  return NextResponse.json({ fields });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasAnyRole(session, ['SUPER_ADMIN', 'WORKSHOP_ADMIN'])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { module, label, fieldType } = await req.json();
  if (!module || !label) {
    return NextResponse.json({ error: 'Module and label are required' }, { status: 400 });
  }

  const field = await prisma.customField.create({
    data: { module, label, fieldType: fieldType || 'text' },
  });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'ADD_CUSTOM_FIELD',
    entity: 'CustomField',
    entityId: field.id,
    details: `Added custom field "${label}" (${fieldType}) to ${module}`,
  });

  return NextResponse.json({ field }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasAnyRole(session, ['SUPER_ADMIN', 'WORKSHOP_ADMIN'])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Field ID required' }, { status: 400 });
  }

  await prisma.customField.delete({ where: { id } });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'DELETE_CUSTOM_FIELD',
    entity: 'CustomField',
    entityId: id,
    details: `Removed custom field ${id}`,
  });

  return NextResponse.json({ ok: true });
}
