import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (!hasPermission(session, 'job_cards', 'edit') && !hasPermission(session, 'inventory', 'edit'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id: jobCardId } = await context.params;
  const { sparePartId, quantity } = await req.json();
  const qty = Number(quantity || 1);

  if (!sparePartId || qty <= 0) {
    return NextResponse.json({ error: 'Valid sparePartId and quantity required' }, { status: 400 });
  }

  const [job, part] = await Promise.all([
    prisma.jobCard.findUnique({ where: { id: jobCardId } }),
    prisma.sparePart.findUnique({ where: { id: sparePartId } }),
  ]);

  if (!job || !part) {
    return NextResponse.json({ error: 'Job card or spare part not found' }, { status: 404 });
  }

  if (part.stockQty < qty) {
    return NextResponse.json(
      { error: `Insufficient stock for ${part.name} (Available: ${part.stockQty}, Requested: ${qty})` },
      { status: 400 }
    );
  }

  const [partRequest, updatedPart] = await prisma.$transaction([
    prisma.partRequest.create({
      data: {
        jobCardId,
        sparePartId,
        quantity: qty,
        status: 'ISSUED',
        notes: `Issued to ${job.jobNumber}`,
      },
    }),
    prisma.sparePart.update({
      where: { id: sparePartId },
      data: { stockQty: part.stockQty - qty },
    }),
    prisma.inventoryMovement.create({
      data: {
        sparePartId,
        userId: session.userId,
        type: 'OUT',
        quantity: qty,
        reason: `Issued to Job ${job.jobNumber}`,
        reference: job.jobNumber,
      },
    }),
  ]);

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'ISSUE_PART_TO_JOB',
    entity: 'JobCard',
    entityId: jobCardId,
    details: `Issued ${qty}x ${part.name} (Cost: ₹${part.costPrice * qty}) to ${job.jobNumber}`,
  });

  return NextResponse.json({ partRequest, remainingStock: updatedPart.stockQty }, { status: 201 });
}
