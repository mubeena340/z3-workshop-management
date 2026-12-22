import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || !hasPermission(session, 'inventory', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [parts, movements, suppliers] = await Promise.all([
    prisma.sparePart.findMany({
      include: { supplier: { select: { name: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.inventoryMovement.findMany({
      include: {
        sparePart: { select: { name: true, sku: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
  ]);

  return NextResponse.json({ parts, movements, suppliers });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'inventory', 'edit')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();

  // Stock adjustment / IN / OUT
  if (body.action === 'MOVEMENT') {
    const { sparePartId, type, quantity, reason, reference } = body;
    const qty = Number(quantity);
    if (!sparePartId || !['IN', 'OUT', 'ADJUSTMENT'].includes(type) || !qty || !reason) {
      return NextResponse.json({ error: 'Invalid inventory movement payload' }, { status: 400 });
    }

    const part = await prisma.sparePart.findUnique({ where: { id: sparePartId } });
    if (!part) {
      return NextResponse.json({ error: 'Spare part not found' }, { status: 404 });
    }

    const delta = type === 'OUT' ? -Math.abs(qty) : Math.abs(qty);
    const newQty = Math.max(0, part.stockQty + delta);

    const [updatedPart, movement] = await prisma.$transaction([
      prisma.sparePart.update({
        where: { id: sparePartId },
        data: { stockQty: newQty },
      }),
      prisma.inventoryMovement.create({
        data: {
          sparePartId,
          userId: session.userId,
          type,
          quantity: qty,
          reason,
          reference: reference || null,
        },
      }),
    ]);

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: `INVENTORY_${type}`,
      entity: 'SparePart',
      entityId: sparePartId,
      details: `${part.sku} ${type} ${qty} (${reason}) -> new stock: ${newQty}`,
    });

    return NextResponse.json({ part: updatedPart, movement });
  }

  // Create new spare part
  if (!hasPermission(session, 'inventory', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { sku, name, category, stockQty, minStockQty, costPrice, sellingPrice, unit } = body;
  if (!sku || !name || !category) {
    return NextResponse.json({ error: 'SKU, name, and category are required' }, { status: 400 });
  }

  let workshopId = session.workshopId;
  if (!workshopId) {
    const ws = await prisma.workshop.findFirst();
    workshopId = ws?.id ?? null;
  }

  const part = await prisma.sparePart.create({
    data: {
      workshopId: workshopId!,
      sku: String(sku).toUpperCase(),
      name,
      category,
      stockQty: Number(stockQty || 0),
      minStockQty: Number(minStockQty || 5),
      costPrice: Number(costPrice || 0),
      sellingPrice: Number(sellingPrice || 0),
      unit: unit || 'pcs',
    },
  });

  await logAudit({
    workshopId,
    userId: session.userId,
    action: 'CREATE_SPARE_PART',
    entity: 'SparePart',
    entityId: part.id,
    details: `Added ${part.sku} - ${part.name}`,
  });

  return NextResponse.json({ part }, { status: 201 });
}
