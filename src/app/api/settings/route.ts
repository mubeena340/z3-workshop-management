import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasAnyRole, logAudit } from '@/lib/auth';

export async function GET() {
  const workshop = await prisma.workshop.findFirst({
    select: { id: true, name: true, code: true, phone: true, email: true, address: true },
  });
  return NextResponse.json({ workshop });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasAnyRole(session, ['SUPER_ADMIN', 'WORKSHOP_ADMIN'])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { name, phone, address } = await req.json();
  const ws = await prisma.workshop.findFirst();
  if (!ws) {
    return NextResponse.json({ error: 'Workshop not found' }, { status: 404 });
  }

  const updated = await prisma.workshop.update({
    where: { id: ws.id },
    data: {
      ...(name ? { name } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(address !== undefined ? { address } : {}),
    },
  });

  await logAudit({
    workshopId: ws.id,
    userId: session.userId,
    action: 'UPDATE_WHITE_LABEL_SETTINGS',
    entity: 'Workshop',
    entityId: ws.id,
    details: `Updated app/workshop name to "${updated.name}"`,
  });

  return NextResponse.json({ workshop: updated });
}
