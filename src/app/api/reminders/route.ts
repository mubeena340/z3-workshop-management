import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const reminders = await prisma.serviceReminder.findMany({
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
