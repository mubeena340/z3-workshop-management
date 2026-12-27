import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || (!hasPermission(session, 'vehicles', 'view') && !hasPermission(session, 'customers', 'view'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get('q')?.trim() || '';
  const isCustomerOnly = session.roles.includes('CUSTOMER') && session.roles.length === 1;

  let customerFilter = {};
  if (isCustomerOnly) {
    const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
    customerFilter = cust ? { customerId: cust.id } : { customerId: 'none' };
  }

  const vehicles = await prisma.vehicle.findMany({
    where: {
      ...customerFilter,
      ...(q
        ? {
            OR: [
              { registrationNumber: { contains: q } },
              { make: { contains: q } },
              { model: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      serviceHistory: { orderBy: { serviceDate: 'desc' }, take: 5 },
      jobCards: { orderBy: { createdAt: 'desc' }, take: 3, select: { id: true, jobNumber: true, currentStage: true, complaints: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  // Rule-based Repeat Repair Intelligence: flag if similar complaints appear in history
  const enriched = vehicles.map((v) => {
    const historyComplaints = v.serviceHistory.map((h) => h.complaints.toLowerCase());
    const recentKeywords = ['brake', 'ac', 'noise', 'vibration', 'oil', 'battery', 'clutch'];
    const recurringAlerts: string[] = [];

    for (const kw of recentKeywords) {
      const matches = historyComplaints.filter((c) => c.includes(kw));
      if (matches.length >= 1 && v.jobCards.some((j) => j.complaints.toLowerCase().includes(kw))) {
        recurringAlerts.push(`Possible recurring "${kw}" issue seen in previous service history — recommend inspection.`);
      }
    }
    return { ...v, recurringAlerts };
  });

  return NextResponse.json({ vehicles: enriched });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'vehicles', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { customerId, registrationNumber, make, model, year, fuelType, vin, color, currentOdometer } = body;

    let resolvedCustomerId = customerId;
    if (session.roles.includes('CUSTOMER') && !resolvedCustomerId) {
      const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
      resolvedCustomerId = cust?.id;
    }

    if (!resolvedCustomerId || !registrationNumber || !make || !model || !year || !fuelType) {
      return NextResponse.json({ error: 'Missing required vehicle fields' }, { status: 400 });
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        customerId: resolvedCustomerId,
        registrationNumber: String(registrationNumber).toUpperCase().replace(/\s+/g, ''),
        make,
        model,
        year: Number(year),
        fuelType,
        vin: vin || null,
        color: color || null,
        currentOdometer: Number(currentOdometer || 0),
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'REGISTER_VEHICLE',
      entity: 'Vehicle',
      entityId: vehicle.id,
      details: `Registered vehicle ${vehicle.registrationNumber}`,
    });

    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (error) {
    console.error('Register vehicle error:', error);
    return NextResponse.json({ error: 'Failed to register vehicle (registration number may already exist)' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || (!hasPermission(session, 'vehicles', 'edit') && !session.roles.includes('CUSTOMER'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id, make, model, year, fuelType, currentOdometer } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Vehicle ID required' }, { status: 400 });
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        ...(make ? { make } : {}),
        ...(model ? { model } : {}),
        ...(year ? { year: Number(year) } : {}),
        ...(fuelType ? { fuelType } : {}),
        ...(currentOdometer !== undefined ? { currentOdometer: Number(currentOdometer) } : {}),
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'UPDATE_VEHICLE',
      entity: 'Vehicle',
      entityId: updated.id,
      details: `Updated vehicle ${updated.registrationNumber}`,
    });

    return NextResponse.json({ vehicle: updated });
  } catch (error) {
    console.error('Update vehicle error:', error);
    return NextResponse.json({ error: 'Failed to update vehicle' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session || (!hasPermission(session, 'vehicles', 'delete') && !session.roles.includes('CUSTOMER'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Vehicle ID required' }, { status: 400 });
  }

  // Clean up dependent records so deletion never fails on foreign key constraints
  await prisma.appointment.deleteMany({ where: { vehicleId: id } });
  const jobs = await prisma.jobCard.findMany({ where: { vehicleId: id }, select: { id: true } });
  for (const j of jobs) {
    await prisma.invoice.deleteMany({ where: { jobCardId: j.id } });
    await prisma.jobCard.delete({ where: { id: j.id } });
  }
  await prisma.vehicle.delete({ where: { id } });

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'DELETE_VEHICLE',
    entity: 'Vehicle',
    entityId: id,
    details: `Removed vehicle ${id}`,
  });

  return NextResponse.json({ ok: true });
}
