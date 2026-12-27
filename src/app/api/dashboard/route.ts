import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isSuperAdmin = session.roles.includes('SUPER_ADMIN');
  const isCustomer = session.roles.includes('CUSTOMER') && session.roles.length === 1;
  const branchFilter = !isSuperAdmin && session.branchId ? { branchId: session.branchId } : {};

  if (isCustomer) {
    const customer = await prisma.customer.findUnique({
      where: { userId: session.userId },
      include: {
        vehicles: true,
        appointments: { include: { vehicle: true }, orderBy: { scheduledDate: 'desc' }, take: 5 },
        jobCards: {
          include: { vehicle: true, estimates: true, additionalRequests: true },
          orderBy: { createdAt: 'desc' },
        },
        invoices: { orderBy: { issuedAt: 'desc' }, take: 5 },
      },
    });
    const notifications = await prisma.notification.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return NextResponse.json({ roleView: 'CUSTOMER', customer, notifications });
  }

  const [
    totalVehicles,
    todayAppointments,
    activeJobs,
    awaitingApproval,
    awaitingInspection,
    completedJobs,
    delayedJobs,
    activeBayJobs,
    lowStockParts,
    invoices,
    technicians,
    notifications,
  ] = await Promise.all([
    prisma.vehicle.count(),
    prisma.appointment.count({
      where: {
        ...branchFilter,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
    }),
    prisma.jobCard.count({
      where: {
        ...branchFilter,
        currentStage: { notIn: ['VEHICLE_DELIVERED'] },
      },
    }),
    prisma.jobCard.count({
      where: {
        ...branchFilter,
        currentStage: { in: ['AWAITING_APPROVAL', 'ADDITIONAL_REPAIR_REQUIRED'] },
      },
    }),
    prisma.jobCard.count({
      where: {
        ...branchFilter,
        currentStage: 'QUALITY_INSPECTION',
      },
    }),
    prisma.jobCard.count({
      where: {
        ...branchFilter,
        currentStage: { in: ['READY_FOR_DELIVERY', 'VEHICLE_DELIVERED'] },
      },
    }),
    prisma.jobCard.findMany({
      where: {
        ...branchFilter,
        OR: [
          { isDelayed: true },
          {
            currentStage: { notIn: ['VEHICLE_DELIVERED', 'READY_FOR_DELIVERY'] },
            stageEnteredAt: { lt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
          },
        ],
      },
      include: { vehicle: true, customer: true, technician: { select: { name: true } } },
      take: 10,
    }),
    prisma.jobCard.findMany({
      where: {
        ...branchFilter,
        currentStage: { notIn: ['VEHICLE_DELIVERED'] },
      },
      include: {
        vehicle: { select: { registrationNumber: true, make: true, model: true } },
        technician: { select: { name: true } },
      },
      take: 12,
    }),
    prisma.sparePart.findMany({
      where: { stockQty: { lte: prisma.sparePart.fields.minStockQty } },
      take: 10,
    }).catch(async () => {
      const all = await prisma.sparePart.findMany();
      return all.filter((p) => p.stockQty <= p.minStockQty);
    }),
    prisma.invoice.findMany({
      where: branchFilter,
      select: { totalAmount: true, paidAmount: true, status: true },
    }),
    prisma.user.findMany({
      where: {
        ...branchFilter,
        userRoles: { some: { role: { name: 'TECHNICIAN' } } },
      },
      select: {
        id: true,
        name: true,
        skillCategory: true,
        assignedJobs: {
          where: { currentStage: { notIn: ['VEHICLE_DELIVERED'] } },
          select: { id: true, jobNumber: true, currentStage: true },
        },
      },
    }),
    prisma.notification.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
  ]);

  const totalRevenue = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const pendingReceivables = invoices.reduce((sum, inv) => sum + (inv.totalAmount - inv.paidAmount), 0);
  const zeroOrUnpaidCount = invoices.filter((i) => i.totalAmount === 0 || i.status !== 'PAID').length;
  const rejectedCount = await prisma.additionalRepairRequest.count({ where: { status: 'REJECTED' } });

  return NextResponse.json({
    roleView: session.roles[0] || 'STAFF',
    stats: {
      totalVehicles,
      todayAppointments,
      activeJobs,
      awaitingApproval,
      awaitingInspection,
      completedJobs,
      delayedCount: delayedJobs.length,
      totalRevenue,
      pendingReceivables,
      lowStockCount: lowStockParts.length,
      leakageCount: zeroOrUnpaidCount + rejectedCount,
    },
    delayedJobs,
    activeBayJobs,
    lowStockParts,
    technicians,
    notifications,
  });
}
