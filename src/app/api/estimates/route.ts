import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'estimates', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { jobCardId, items, discount = 0, taxRate = 18 } = await req.json();
    if (!jobCardId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Job card ID and at least one item are required' }, { status: 400 });
    }

    let labourTotal = 0;
    let partsTotal = 0;
    let serviceTotal = 0;

    const formattedItems = items.map((item: { itemType: string; description: string; quantity: number; unitPrice: number; sparePartId?: string }) => {
      const qty = Number(item.quantity || 1);
      const price = Number(item.unitPrice || 0);
      const total = qty * price;
      if (item.itemType === 'LABOUR') labourTotal += total;
      else if (item.itemType === 'PART') partsTotal += total;
      else serviceTotal += total;

      return {
        itemType: item.itemType,
        sparePartId: item.sparePartId || null,
        description: item.description,
        quantity: qty,
        unitPrice: price,
        totalPrice: total,
      };
    });

    const subtotal = labourTotal + partsTotal + serviceTotal - Number(discount);
    const taxAmount = Math.max(0, subtotal * (Number(taxRate) / 100));
    const grandTotal = Math.max(0, subtotal + taxAmount);

    const existingCount = await prisma.estimate.count({ where: { jobCardId } });

    const estimate = await prisma.estimate.create({
      data: {
        jobCardId,
        version: existingCount + 1,
        labourTotal,
        partsTotal,
        serviceTotal,
        discount: Number(discount),
        taxRate: Number(taxRate),
        taxAmount,
        grandTotal,
        status: 'SENT',
        items: { create: formattedItems },
      },
      include: { items: true },
    });

    await prisma.jobCard.update({
      where: { id: jobCardId },
      data: { currentStage: 'AWAITING_APPROVAL', stageEnteredAt: new Date() },
    });

    await prisma.jobStageLog.create({
      data: {
        jobCardId,
        stage: 'AWAITING_APPROVAL',
        changedById: session.userId,
        notes: `Estimate v${estimate.version} sent (₹${grandTotal.toFixed(2)})`,
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'CREATE_ESTIMATE',
      entity: 'Estimate',
      entityId: estimate.id,
      details: `Created estimate v${estimate.version} for ₹${grandTotal.toFixed(2)}`,
    });

    return NextResponse.json({ estimate }, { status: 201 });
  } catch (error) {
    console.error('Create estimate error:', error);
    return NextResponse.json({ error: 'Failed to create estimate' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'estimates', 'approve')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { estimateId, status, customerNotes } = await req.json();
  if (!estimateId || !['APPROVED', 'REJECTED', 'CLARIFICATION_REQUESTED'].includes(status)) {
    return NextResponse.json({ error: 'Invalid estimate approval payload' }, { status: 400 });
  }

  const updated = await prisma.estimate.update({
    where: { id: estimateId },
    data: {
      status,
      customerNotes: customerNotes || null,
      approvedAt: status === 'APPROVED' ? new Date() : undefined,
      rejectedAt: status === 'REJECTED' ? new Date() : undefined,
    },
  });

  if (status === 'APPROVED') {
    await prisma.jobCard.update({
      where: { id: updated.jobCardId },
      data: { currentStage: 'REPAIR_IN_PROGRESS', stageEnteredAt: new Date() },
    });
    await prisma.jobStageLog.create({
      data: {
        jobCardId: updated.jobCardId,
        stage: 'REPAIR_IN_PROGRESS',
        changedById: session.userId,
        notes: 'Customer approved estimate — Repair In Progress',
      },
    });
  }

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: `ESTIMATE_${status}`,
    entity: 'Estimate',
    entityId: estimateId,
    details: `Estimate ${status} by ${session.email}`,
  });

  return NextResponse.json({ estimate: updated });
}
