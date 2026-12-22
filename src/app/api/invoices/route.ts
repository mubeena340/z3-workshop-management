import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission, logAudit } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || !hasPermission(session, 'billing', 'view')) {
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

  if (!isCustomerOnly) {
    const jobsWithoutInvoice = await prisma.jobCard.findMany({
      where: {
        ...whereClause,
        currentStage: { in: ['READY_FOR_DELIVERY', 'VEHICLE_DELIVERED'] },
        invoice: null,
      },
      include: {
        estimates: { where: { status: 'APPROVED' }, orderBy: { version: 'desc' }, take: 1 },
        additionalRequests: { where: { status: 'APPROVED' } },
      },
    });

    for (const job of jobsWithoutInvoice) {
      const est =
        job.estimates[0] ||
        (await prisma.estimate.findFirst({
          where: { jobCardId: job.id, status: 'SENT' },
          orderBy: { version: 'desc' },
        }));
      const extraTotal = job.additionalRequests.reduce((s, r) => s + r.estimatedCost, 0);
      const subtotal = (est ? est.labourTotal + est.partsTotal + est.serviceTotal : 0) + extraTotal;
      const discount = est?.discount || 0;
      const taxAmount = Math.max(0, (subtotal - discount) * 0.18);
      const totalAmount = Math.max(0, subtotal - discount + taxAmount);
      const invCount = await prisma.invoice.count();
      const invoiceNumber = `INV-${new Date().getFullYear()}-${1001 + invCount}`;
      await prisma.invoice.create({
        data: {
          invoiceNumber,
          branchId: job.branchId,
          customerId: job.customerId,
          jobCardId: job.id,
          subtotal,
          discount,
          taxAmount,
          totalAmount,
          paidAmount: 0,
          status: 'UNPAID',
        },
      });
    }

    // Recalculate any UNPAID ₹0 invoice if an estimate exists
    const zeroInvoices = await prisma.invoice.findMany({
      where: { ...whereClause, status: 'UNPAID', totalAmount: 0 },
    });
    for (const inv of zeroInvoices) {
      const est = await prisma.estimate.findFirst({
        where: { jobCardId: inv.jobCardId, status: { in: ['APPROVED', 'SENT'] } },
        orderBy: { version: 'desc' },
      });
      if (est && est.grandTotal > 0) {
        await prisma.invoice.update({
          where: { id: inv.id },
          data: {
            subtotal: est.labourTotal + est.partsTotal + est.serviceTotal,
            discount: est.discount,
            taxAmount: est.taxAmount,
            totalAmount: est.grandTotal,
          },
        });
      }
    }
  }

  const invoices = await prisma.invoice.findMany({
    where: whereClause,
    include: {
      customer: { select: { name: true, phone: true } },
      jobCard: {
        select: {
          jobNumber: true,
          vehicle: { select: { registrationNumber: true, make: true, model: true } },
        },
      },
      payments: { orderBy: { paidAt: 'desc' } },
    },
    orderBy: { issuedAt: 'desc' },
  });

  return NextResponse.json({ invoices });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'billing', 'create')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { jobCardId } = await req.json();
    const job = await prisma.jobCard.findUnique({
      where: { id: jobCardId },
      include: {
        estimates: { where: { status: 'APPROVED' }, orderBy: { version: 'desc' }, take: 1 },
        additionalRequests: { where: { status: 'APPROVED' } },
        invoice: true,
      },
    });

    if (!job) {
      return NextResponse.json({ error: 'Job card not found' }, { status: 404 });
    }
    if (job.invoice) {
      return NextResponse.json({ error: 'Invoice already exists for this job card' }, { status: 400 });
    }

    const est = job.estimates[0];
    const extraTotal = job.additionalRequests.reduce((s, r) => s + r.estimatedCost, 0);
    const subtotal = (est ? est.labourTotal + est.partsTotal + est.serviceTotal : 0) + extraTotal;
    const discount = est?.discount || 0;
    const taxAmount = Math.max(0, (subtotal - discount) * 0.18);
    const totalAmount = Math.max(0, subtotal - discount + taxAmount);

    const count = await prisma.invoice.count();
    const invoiceNumber = `INV-${new Date().getFullYear()}-${1001 + count}`;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        branchId: job.branchId,
        customerId: job.customerId,
        jobCardId: job.id,
        subtotal,
        discount,
        taxAmount,
        totalAmount,
        paidAmount: 0,
        status: 'UNPAID',
      },
    });

    await logAudit({
      workshopId: session.workshopId,
      userId: session.userId,
      action: 'GENERATE_INVOICE',
      entity: 'Invoice',
      entityId: invoice.id,
      details: `Generated ${invoiceNumber} for ₹${totalAmount.toFixed(2)}`,
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    console.error('Generate invoice error:', error);
    return NextResponse.json({ error: 'Failed to generate invoice' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'billing', 'approve')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { invoiceId, amount, method, reference } = await req.json();
  const payAmount = Number(amount);
  if (!invoiceId || !payAmount || payAmount <= 0 || !method) {
    return NextResponse.json({ error: 'Invalid payment payload' }, { status: 400 });
  }

  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) {
    return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  }

  const newPaid = invoice.paidAmount + payAmount;
  const newStatus = newPaid >= invoice.totalAmount - 0.5 ? 'PAID' : 'PARTIAL';

  const [payment, updatedInvoice] = await prisma.$transaction([
    prisma.payment.create({
      data: { invoiceId, amount: payAmount, method, reference: reference || null },
    }),
    prisma.invoice.update({
      where: { id: invoiceId },
      data: { paidAmount: newPaid, status: newStatus },
    }),
  ]);

  await logAudit({
    workshopId: session.workshopId,
    userId: session.userId,
    action: 'RECORD_PAYMENT',
    entity: 'Invoice',
    entityId: invoiceId,
    details: `Recorded ₹${payAmount} via ${method} -> ${newStatus}`,
  });

  return NextResponse.json({ payment, invoice: updatedInvoice });
}
