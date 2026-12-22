import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Live Repair Tracker & One-Tap Additional Repair Approval
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const job = await prisma.jobCard.findUnique({
    where: { trackingToken: token },
    include: {
      branch: { select: { name: true, city: true, phone: true } },
      customer: { select: { name: true } },
      vehicle: { select: { registrationNumber: true, make: true, model: true, year: true } },
      technician: { select: { name: true } },
      stageLogs: { orderBy: { enteredAt: 'asc' } },
      inspectionItems: true,
      qualityInspections: {
        include: { inspector: { select: { name: true } } },
        orderBy: { inspectedAt: 'desc' },
        take: 1,
      },
      estimates: { include: { items: true }, orderBy: { version: 'desc' }, take: 1 },
      additionalRequests: { orderBy: { createdAt: 'desc' } },
      photos: true,
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Tracking link not found' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const { requestId, estimateId, decision } = await req.json();

  if ((!requestId && !estimateId) || !['APPROVED', 'REJECTED'].includes(decision)) {
    return NextResponse.json({ error: 'Invalid decision' }, { status: 400 });
  }

  const job = await prisma.jobCard.findUnique({ where: { trackingToken: token } });
  if (!job) {
    return NextResponse.json({ error: 'Tracking link not found' }, { status: 404 });
  }

  if (estimateId) {
    const updatedEst = await prisma.estimate.update({
      where: { id: estimateId },
      data: {
        status: decision,
        approvedAt: decision === 'APPROVED' ? new Date() : undefined,
        rejectedAt: decision === 'REJECTED' ? new Date() : undefined,
      },
    });

    if (decision === 'APPROVED') {
      await prisma.jobCard.update({
        where: { id: job.id },
        data: { currentStage: 'REPAIR_IN_PROGRESS', stageEnteredAt: new Date(), isDelayed: false, delayReason: null },
      });
      await prisma.jobStageLog.create({
        data: {
          jobCardId: job.id,
          stage: 'REPAIR_IN_PROGRESS',
          notes: `Customer approved Estimate v${updatedEst.version} (₹${updatedEst.grandTotal.toFixed(2)}) via Live Tracker`,
        },
      });
    }
    return NextResponse.json({ estimate: updatedEst });
  }

  const updatedReq = await prisma.additionalRepairRequest.update({
    where: { id: requestId },
    data: { status: decision, respondedAt: new Date() },
  });

  await prisma.jobCard.update({
    where: { id: job.id },
    data: {
      currentStage: 'REPAIR_IN_PROGRESS',
      stageEnteredAt: new Date(),
      isDelayed: false,
      delayReason: null,
    },
  });

  await prisma.jobStageLog.create({
    data: {
      jobCardId: job.id,
      stage: 'REPAIR_IN_PROGRESS',
      notes: `Customer ${decision.toLowerCase()} additional repair: ${updatedReq.title} via One-Tap Tracker`,
    },
  });

  return NextResponse.json({ request: updatedReq });
}
