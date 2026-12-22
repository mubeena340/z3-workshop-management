import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'customers', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get('q')?.trim() || '';
  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q } },
            { phone: { contains: q } },
            { email: { contains: q } },
          ],
        }
      : undefined,
    include: {
      vehicles: true,
      _count: { select: { jobCards: true, invoices: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ customers });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'customers', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { name, phone, email, address, city } = body;
    if (!name || !phone) {
      return NextResponse.json({ error: 'Name and phone are required' }, { status: 400 });
    }

    let workshopId = session.workshopId;
    if (!workshopId) {
      const ws = await prisma.workshop.findFirst();
      workshopId = ws?.id ?? null;
    }
    if (!workshopId) {
      return NextResponse.json({ error: 'No workshop found' }, { status: 400 });
    }

    let userId: string | null = null;
    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (!existingUser) {
        const custRole = await prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
        if (custRole) {
          const passwordHash = await bcrypt.hash('password123', 10);
          const newUser = await prisma.user.create({
            data: {
              workshopId,
              name,
              email: normalizedEmail,
              phone,
              passwordHash,
              userRoles: { create: { roleId: custRole.id } },
            },
          });
          userId = newUser.id;
        }
      } else {
        userId = existingUser.id;
      }
    }

    const customer = await prisma.customer.create({
      data: { workshopId, userId, name, phone, email: email || null, address, city },
    });

    await logAudit({
      workshopId,
      userId: session.userId,
      action: 'CREATE_CUSTOMER',
      entity: 'Customer',
      entityId: customer.id,
      details: `Registered customer ${name}`,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error('Create customer error:', error);
    return NextResponse.json({ error: 'Failed to create customer' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'customers', 'delete')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Customer ID required' }, { status: 400 });
  }

  const cust = await prisma.customer.findFirst({
    where: { OR: [{ id }, { userId: id }] },
  });

  if (cust) {
    await prisma.invoice.deleteMany({ where: { customerId: cust.id } });
    await prisma.appointment.deleteMany({ where: { customerId: cust.id } });
    await prisma.jobCard.deleteMany({ where: { customerId: cust.id } });
    await prisma.vehicle.deleteMany({ where: { customerId: cust.id } });
    await prisma.customer.delete({ where: { id: cust.id } });
    if (cust.userId) {
      await prisma.user.delete({ where: { id: cust.userId } }).catch(() => {});
    }
  } else {
    await prisma.user.delete({ where: { id } }).catch(() => {});
  }

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'DELETE_CUSTOMER',
    entity: 'Customer',
    entityId: id,
    details: `Deleted customer ${id}`,
  });

  return NextResponse.json({ ok: true });
}
