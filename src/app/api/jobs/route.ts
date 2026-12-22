import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'job_cards', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const stage = req.nextUrl.searchParams.get('stage');
  const isTechOnly = session.roles.includes('TECHNICIAN') && session.roles.length === 1;
  const isCustomerOnly = session.roles.includes('CUSTOMER') && session.roles.length === 1;

  let whereClause: Record<string, unknown> = {};
  if (isTechOnly) {
    whereClause = { technicianId: session.userId };
  } else if (isCustomerOnly) {
    const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
    whereClause = cust ? { customerId: cust.id } : { customerId: 'none' };
  } else if (!session.roles.includes('SUPER_ADMIN') && session.branchId) {
    whereClause = { branchId: session.branchId };
  }

  if (stage) {
    whereClause.currentStage = stage;
  }

  const jobs = await prisma.jobCard.findMany({
    where: whereClause,
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      vehicle: { select: { id: true, registrationNumber: true, make: true, model: true, fuelType: true } },
      technician: { select: { id: true, name: true, skillCategory: true } },
      advisor: { select: { id: true, name: true } },
      estimates: { orderBy: { version: 'desc' }, take: 1 },
      inspectionItems: true,
      additionalRequests: true,
      qualityInspections: { orderBy: { inspectedAt: 'desc' }, take: 1 },
      invoice: { select: { id: true, invoiceNumber: true, status: true, totalAmount: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'job_cards', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const {
      customerId,
      vehicleId,
      appointmentId,
      odometerIn,
      fuelLevel,
      complaints,
      existingDamages,
      bayNumber,
      priority,
      technicianId,
      inspectionItems,
      photos,
    } = body;

    if (!customerId || !vehicleId || !complaints) {
      return NextResponse.json({ error: 'Customer, vehicle, and complaints are required' }, { status: 400 });
    }

    let branchId = session.branchId;
    if (!branchId) {
      const b = await prisma.branch.findFirst();
      branchId = b?.id ?? null;
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No branch found' }, { status: 400 });
    }

    const count = await prisma.jobCard.count();
    const jobNumber = `JC-${new Date().getFullYear()}-${1001 + count}`;

    const job = await prisma.jobCard.create({
      data: {
        jobNumber,
        branchId,
        customerId,
        vehicleId,
        appointmentId: appointmentId || null,
        advisorId: session.userId,
        technicianId: technicianId || null,
        bayNumber: bayNumber || 'Bay 1',
        currentStage: 'INITIAL_INSPECTION',
        odometerIn: Number(odometerIn || 0),
        fuelLevel: fuelLevel || '50%',
        complaints,
        existingDamages: existingDamages || null,
        priority: priority || 'NORMAL',
        estimatedCompletion: new Date(Date.now() + 6 * 60 * 60 * 1000),
        stageLogs: {
          create: [
            { stage: 'VEHICLE_RECEIVED', changedById: session.userId, notes: 'Vehicle arrived at workshop' },
            { stage: 'INITIAL_INSPECTION', changedById: session.userId, notes: 'Job card created & initial inspection started' },
          ],
        },
        inspectionItems: inspectionItems?.length
          ? { create: inspectionItems }
          : {
              create: String(complaints)
                .split(',')
                .map((c) => c.trim())
                .filter(Boolean)
                .map((c) => ({ category: 'Service', itemName: c, status: 'ATTENTION' })),
            },
        photos: Array.isArray(photos) && photos.length > 0
          ? {
              create: photos.map((p: { stage?: string; caption?: string; imageUrl: string }) => ({
                stage: p.stage || 'BEFORE',
                caption: p.caption || 'Before-service inspection photo',
                imageUrl: p.imageUrl,
              })),
            }
          : undefined,
      },
      include: { customer: true, vehicle: true },
    });

    if (appointmentId) {
      await prisma.appointment.update({
        where: { id: appointmentId },
        data: { status: 'IN_SERVICE' },
      });
    }

    if (job.customer.userId) {
      await prisma.notification.create({
        data: {
          userId: job.customer.userId,
          title: `Vehicle Checked In (${job.jobNumber})`,
          message: `Your ${job.vehicle.make} ${job.vehicle.model} (${job.vehicle.registrationNumber}) has been received. Track live progress anytime.`,
          type: 'INFO',
          link: `/track/${job.trackingToken}`,
        },
      });
    }

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'CREATE_JOB_CARD',
      entity: 'JobCard',
      entityId: job.id,
      details: `Created ${job.jobNumber} for ${job.vehicle.registrationNumber}`,
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    console.error('Create job card error:', error);
    return NextResponse.json({ error: 'Failed to create job card' }, { status: 500 });
  }
}
