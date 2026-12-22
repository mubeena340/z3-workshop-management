import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || !hasPermission(session, 'appointments', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const isCustomerOnly = session.roles.includes('CUSTOMER') && session.roles.length === 1;
  let whereClause: Record<string, unknown> = {};
  if (isCustomerOnly) {
    const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
    whereClause = cust ? { customerId: cust.id } : { customerId: 'none' };
  } else if (!session.roles.includes('SUPER_ADMIN') && session.branchId) {
    whereClause = { branchId: session.branchId };
  }

  const appointments = await prisma.appointment.findMany({
    where: whereClause,
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      vehicle: { select: { id: true, registrationNumber: true, make: true, model: true } },
      branch: { select: { id: true, name: true } },
    },
    orderBy: { scheduledDate: 'asc' },
  });

  return NextResponse.json({ appointments });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'appointments', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { customerId, vehicleId, branchId, serviceType, scheduledDate, timeSlot, notes } = body;

    let resolvedCustomerId = customerId;
    if (session.roles.includes('CUSTOMER') && !resolvedCustomerId) {
      const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
      resolvedCustomerId = cust?.id;
    }

    let resolvedBranchId = branchId || session.branchId;
    if (!resolvedBranchId) {
      const b = await prisma.branch.findFirst();
      resolvedBranchId = b?.id;
    }

    if (!resolvedCustomerId || !vehicleId || !resolvedBranchId || !serviceType || !scheduledDate || !timeSlot) {
      return NextResponse.json({ error: 'Missing required appointment fields' }, { status: 400 });
    }

    const appointment = await prisma.appointment.create({
      data: {
        branchId: resolvedBranchId,
        customerId: resolvedCustomerId,
        vehicleId,
        serviceType,
        scheduledDate: new Date(scheduledDate),
        timeSlot,
        notes: notes || null,
        status: session.roles.includes('CUSTOMER') ? 'PENDING' : 'CONFIRMED',
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'CREATE_APPOINTMENT',
      entity: 'Appointment',
      entityId: appointment.id,
      details: `Booked ${serviceType} for ${timeSlot}`,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    console.error('Create appointment error:', error);
    return NextResponse.json({ error: 'Failed to create appointment' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'appointments', 'edit')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id, status, scheduledDate, timeSlot } = await req.json();
  if (!id) {
    return NextResponse.json({ error: 'Appointment ID required' }, { status: 400 });
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: {
      ...(status ? { status } : {}),
      ...(scheduledDate ? { scheduledDate: new Date(scheduledDate) } : {}),
      ...(timeSlot ? { timeSlot } : {}),
    },
  });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'UPDATE_APPOINTMENT',
    entity: 'Appointment',
    entityId: updated.id,
    details: `Updated appointment status to ${updated.status}`,
  });

  return NextResponse.json({ appointment: updated });
}
