import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isCustomerOnly = session.roles.includes('CUSTOMER') && session.roles.length === 1;
  let whereClause: Record<string, unknown> = {};
  if (isCustomerOnly) {
    const cust = await prisma.customer.findUnique({ where: { userId: session.userId } });
    whereClause = cust ? { vehicle: { customerId: cust.id } } : { id: 'none' };
  }

  const reminders = await prisma.serviceReminder.findMany({
    where: whereClause,
    include: {
      vehicle: {
        include: {
          customer: { select: { name: true, phone: true } },
        },
      },
    },
    orderBy: { dueDate: 'asc' },
    take: 20,
  });

  return NextResponse.json({ reminders });
}
