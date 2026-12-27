import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, hasPermission } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || !hasPermission(session, 'reports', 'view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const period = req.nextUrl.searchParams.get('period') || 'month';
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [jobs, invoices, serviceHistory] = await Promise.all([
    prisma.jobCard.findMany({
      where: { createdAt: { gte: since } },
      include: {
        vehicle: { select: { registrationNumber: true, make: true, model: true } },
        customer: { select: { name: true } },
        technician: { select: { name: true } },
        invoice: { select: { totalAmount: true, paidAmount: true, status: true } },
        partRequests: { include: { sparePart: { select: { costPrice: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.invoice.findMany({
      where: { issuedAt: { gte: since } },
      select: { totalAmount: true, paidAmount: true, status: true },
    }),
    prisma.serviceHistory.findMany({
      where: { serviceDate: { gte: since } },
      include: { vehicle: { select: { registrationNumber: true, make: true, model: true } } },
      orderBy: { serviceDate: 'desc' },
      take: 20,
    }),
  ]);

  const totalRevenue = invoices.reduce((s, i) => s + i.paidAmount, 0);
  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
  const completedCount = jobs.filter((j) =>
    ['READY_FOR_DELIVERY', 'VEHICLE_DELIVERED'].includes(j.currentStage)
  ).length;

  return NextResponse.json({
    period,
    summary: {
      totalJobs: jobs.length,
      completedCount,
      totalRevenue,
      totalBilled,
      pendingAmount: Math.max(0, totalBilled - totalRevenue),
    },
    jobs,
    serviceHistory,
  });
}
