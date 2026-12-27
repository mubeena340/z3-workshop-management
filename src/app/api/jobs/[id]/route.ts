import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'job_cards', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const job = await prisma.jobCard.findUnique({
    where: { id },
    include: {
      customer: true,
      vehicle: { include: { serviceHistory: { orderBy: { serviceDate: 'desc' }, take: 5 } } },
      advisor: { select: { id: true, name: true } },
      technician: { select: { id: true, name: true, skillCategory: true } },
      stageLogs: { include: { changedBy: { select: { name: true } } }, orderBy: { enteredAt: 'asc' } },
      inspectionItems: true,
      photos: true,
      estimates: { include: { items: true }, orderBy: { version: 'desc' } },
      additionalRequests: { orderBy: { createdAt: 'desc' } },
      qualityInspections: { include: { inspector: { select: { name: true } } }, orderBy: { inspectedAt: 'desc' } },
      invoice: { include: { payments: true } },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job card not found' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const { action } = body;

  const existing = await prisma.jobCard.findUnique({
    where: { id },
    include: { customer: true, vehicle: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Job card not found' }, { status: 404 });
  }

  // 0. Technician Time Tracking (START_TIMER / STOP_TIMER)
  if (action === 'START_TIMER') {
    const updated = await prisma.jobCard.update({
      where: { id },
      data: { timerStartedAt: new Date() },
    });
    return NextResponse.json({ job: updated });
  }

  if (action === 'STOP_TIMER') {
    if (!existing.timerStartedAt) {
      return NextResponse.json({ error: 'Timer is not running' }, { status: 400 });
    }
    const elapsedHours = Math.max(
      0.1,
      Number(((Date.now() - new Date(existing.timerStartedAt).getTime()) / (1000 * 60 * 60)).toFixed(2))
    );
    const updated = await prisma.jobCard.update({
      where: { id },
      data: {
        actualHours: Number((existing.actualHours + elapsedHours).toFixed(2)),
        timerStartedAt: null,
      },
    });
    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'LOG_TECH_TIME',
      entity: 'JobCard',
      entityId: id,
      details: `Logged ${elapsedHours} hrs on ${existing.jobNumber} (Total: ${updated.actualHours} hrs)`,
    });
    return NextResponse.json({ job: updated });
  }

  // 1. Toggle individual service task (InspectionItem)
  if (action === 'TOGGLE_TASK') {
    const item = await prisma.inspectionItem.findUnique({ where: { id: body.itemId } });
    if (!item) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    const nextStatus = item.status === 'OK' ? 'ATTENTION' : 'OK';
    const updatedItem = await prisma.inspectionItem.update({
      where: { id: item.id },
      data: { status: nextStatus },
    });
    return NextResponse.json({ item: updatedItem });
  }

  // 2. Assign Technician / Bay
  if (action === 'ASSIGN_TECHNICIAN') {
    if (!hasPermission(session, 'job_cards', 'manage') && !hasPermission(session, 'job_cards', 'edit')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const updated = await prisma.jobCard.update({
      where: { id },
      data: {
        technicianId: body.technicianId || null,
        bayNumber: body.bayNumber || existing.bayNumber,
      },
    });
    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'ASSIGN_TECHNICIAN',
      entity: 'JobCard',
      entityId: id,
      details: `Assigned technician ${body.technicianId} to ${existing.jobNumber}`,
    });
    return NextResponse.json({ job: updated });
  }

  // 2. Update Stage (enforces QC gate before READY_FOR_DELIVERY)
  if (action === 'UPDATE_STAGE') {
    if (!hasPermission(session, 'job_cards', 'edit')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const nextStage = body.stage as string;
    if (nextStage === 'READY_FOR_DELIVERY') {
      const qcApproved = await prisma.qualityInspection.findFirst({
        where: { jobCardId: id, status: 'APPROVED' },
      });
      if (!qcApproved) {
        return NextResponse.json(
          { error: 'Quality Inspection must be APPROVED before moving to Ready for Delivery.' },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.jobCard.update({
      where: { id },
      data: {
        currentStage: nextStage,
        stageEnteredAt: new Date(),
        isDelayed: false,
        delayReason: null,
        completedAt: nextStage === 'VEHICLE_DELIVERED' ? new Date() : existing.completedAt,
      },
    });

    await prisma.jobStageLog.create({
      data: {
        jobCardId: id,
        stage: nextStage,
        changedById: session.userId,
        notes: body.notes || `Moved to ${nextStage}`,
      },
    });

    // Auto-generate GST Invoice if moving to READY_FOR_DELIVERY or VEHICLE_DELIVERED and no invoice exists yet
    if (nextStage === 'READY_FOR_DELIVERY' || nextStage === 'VEHICLE_DELIVERED') {
      const existingInv = await prisma.invoice.findUnique({ where: { jobCardId: id } });
      if (!existingInv) {
        const est = await prisma.estimate.findFirst({
          where: { jobCardId: id, status: 'APPROVED' },
          orderBy: { version: 'desc' },
        });
        const extraReqs = await prisma.additionalRepairRequest.findMany({
          where: { jobCardId: id, status: 'APPROVED' },
        });
        const extraTotal = extraReqs.reduce((s, r) => s + r.estimatedCost, 0);
        const subtotal = (est ? est.labourTotal + est.partsTotal + est.serviceTotal : 0) + extraTotal;
        const discount = est?.discount || 0;
        const taxAmount = Math.max(0, (subtotal - discount) * 0.18);
        const totalAmount = Math.max(0, subtotal - discount + taxAmount);
        const invCount = await prisma.invoice.count();
        const invoiceNumber = `INV-${new Date().getFullYear()}-${1001 + invCount}`;

        await prisma.invoice.create({
          data: {
            invoiceNumber,
            branchId: existing.branchId,
            customerId: existing.customerId,
            jobCardId: id,
            subtotal,
            discount,
            taxAmount,
            totalAmount,
            paidAmount: 0,
            status: 'UNPAID',
          },
        });
      }
    }

    // If delivered, record in ServiceHistory & schedule 6-month reminder
    if (nextStage === 'VEHICLE_DELIVERED') {
      await prisma.serviceHistory.create({
        data: {
          vehicleId: existing.vehicleId,
          jobNumber: existing.jobNumber,
          serviceDate: new Date(),
          odometer: existing.odometerIn,
          complaints: existing.complaints,
          workPerformed: body.notes || 'Completed workshop service',
          totalCost: 0,
        },
      });
      await prisma.serviceReminder.create({
        data: {
          vehicleId: existing.vehicleId,
          dueDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
          dueOdometer: existing.odometerIn + 10000,
          message: `Hi ${existing.customer.name}, your ${existing.vehicle.make} ${existing.vehicle.model} (${existing.vehicle.registrationNumber}) is due for its next periodic service.`,
        },
      });
    }

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'UPDATE_STAGE',
      entity: 'JobCard',
      entityId: id,
      details: `${existing.jobNumber} moved to ${nextStage}`,
    });

    return NextResponse.json({ job: updated });
  }

  // 3. Add Additional Repair Request (Technician / Advisor)
  if (action === 'ADD_ADDITIONAL_REPAIR') {
    const reqRecord = await prisma.additionalRepairRequest.create({
      data: {
        jobCardId: id,
        title: body.title,
        description: body.description,
        estimatedCost: Number(body.estimatedCost),
        photoUrl: body.photoUrl || null,
        status: 'PENDING',
      },
    });

    await prisma.jobCard.update({
      where: { id },
      data: { currentStage: 'ADDITIONAL_REPAIR_REQUIRED', stageEnteredAt: new Date() },
    });

    await prisma.jobStageLog.create({
      data: {
        jobCardId: id,
        stage: 'ADDITIONAL_REPAIR_REQUIRED',
        changedById: session.userId,
        notes: `Additional repair requested: ${body.title} (₹${body.estimatedCost})`,
      },
    });

    if (existing.customer.userId) {
      await prisma.notification.create({
        data: {
          userId: existing.customer.userId,
          title: `Approval Needed: ${body.title}`,
          message: `Extra repair identified on ${existing.vehicle.registrationNumber} (₹${body.estimatedCost}). Tap to approve or decline.`,
          type: 'APPROVAL',
          link: `/track/${existing.trackingToken}`,
        },
      });
    }

    return NextResponse.json({ additionalRequest: reqRecord });
  }

  // 4. Quality Inspection (Quality Inspector only)
  if (action === 'QUALITY_INSPECTION') {
    if (!hasPermission(session, 'quality_inspection', 'approve')) {
      return NextResponse.json({ error: 'Only Quality Inspectors can verify jobs' }, { status: 403 });
    }
    const approved = body.status === 'APPROVED';
    const qc = await prisma.qualityInspection.create({
      data: {
        jobCardId: id,
        inspectorId: session.userId,
        checklistOk: Boolean(body.checklistOk),
        roadTestOk: Boolean(body.roadTestOk),
        cleanlinessOk: Boolean(body.cleanlinessOk),
        status: approved ? 'APPROVED' : 'REJECTED',
        notes: body.notes || null,
      },
    });

    const nextStage = approved ? 'READY_FOR_DELIVERY' : 'REPAIR_IN_PROGRESS';
    await prisma.jobCard.update({
      where: { id },
      data: { currentStage: nextStage, stageEnteredAt: new Date() },
    });

    await prisma.jobStageLog.create({
      data: {
        jobCardId: id,
        stage: nextStage,
        changedById: session.userId,
        notes: approved ? 'QC Passed — Ready for Delivery' : `QC Rejected: ${body.notes || 'Rework required'}`,
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'QUALITY_INSPECTION',
      entity: 'JobCard',
      entityId: id,
      details: `${existing.jobNumber} QC ${qc.status}`,
    });

    return NextResponse.json({ qualityInspection: qc });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
