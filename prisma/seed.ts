import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const MODULES = [
  'dashboard',
  'customers',
  'vehicles',
  'appointments',
  'job_cards',
  'estimates',
  'quality_inspection',
  'inventory',
  'billing',
  'reports',
  'users',
  'workshops',
  'audit_logs',
] as const;

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'] as const;

const ROLE_DEFINITIONS = [
  {
    name: 'SUPER_ADMIN',
    displayName: 'Super Admin',
    description: 'Platform-wide access across all workshops, branches, users, and audit logs.',
    permissions: MODULES.flatMap((m) => ACTIONS.map((a) => `${m}:${a}`)),
  },
  {
    name: 'WORKSHOP_ADMIN',
    displayName: 'Workshop Admin',
    description: 'Manages workshop operations, employees, customers, inventory, and billing.',
    permissions: [
      'dashboard:view', 'customers:view', 'customers:create', 'customers:edit', 'customers:delete',
      'vehicles:view', 'vehicles:create', 'vehicles:edit',
      'appointments:view', 'appointments:create', 'appointments:edit', 'appointments:manage',
      'job_cards:view', 'job_cards:create', 'job_cards:edit', 'job_cards:manage',
      'estimates:view', 'estimates:create', 'estimates:edit', 'estimates:approve',
      'quality_inspection:view', 'inventory:view', 'inventory:create', 'inventory:edit', 'inventory:manage',
      'billing:view', 'billing:create', 'billing:edit', 'billing:export',
      'reports:view', 'reports:export', 'users:view', 'users:create', 'users:edit', 'users:manage',
      'audit_logs:view',
    ],
  },
  {
    name: 'WORKSHOP_MANAGER',
    displayName: 'Workshop Manager',
    description: 'Oversees daily workshop operations, technician assignment, and delay alerts.',
    permissions: [
      'dashboard:view', 'customers:view', 'vehicles:view', 'appointments:view', 'appointments:edit',
      'job_cards:view', 'job_cards:edit', 'job_cards:manage',
      'estimates:view', 'quality_inspection:view', 'inventory:view', 'reports:view', 'reports:export',
    ],
  },
  {
    name: 'SERVICE_ADVISOR',
    displayName: 'Service Advisor',
    description: 'Handles customer intake, vehicle inspection, job cards, and estimates.',
    permissions: [
      'dashboard:view', 'customers:view', 'customers:create', 'customers:edit',
      'vehicles:view', 'vehicles:create', 'vehicles:edit',
      'appointments:view', 'appointments:create', 'appointments:edit',
      'job_cards:view', 'job_cards:create', 'job_cards:edit',
      'estimates:view', 'estimates:create', 'estimates:edit',
    ],
  },
  {
    name: 'TECHNICIAN',
    displayName: 'Technician / Mechanic',
    description: 'Executes assigned repairs, logs findings, uploads photos, and submits for QC.',
    permissions: [
      'dashboard:view', 'vehicles:view', 'job_cards:view', 'job_cards:edit', 'inventory:view',
    ],
  },
  {
    name: 'QUALITY_INSPECTOR',
    displayName: 'Quality Inspector',
    description: 'Independently verifies completed repairs before vehicle delivery.',
    permissions: [
      'dashboard:view', 'vehicles:view', 'job_cards:view', 'quality_inspection:view', 'quality_inspection:approve',
    ],
  },
  {
    name: 'INVENTORY_MANAGER',
    displayName: 'Inventory Manager',
    description: 'Manages spare parts catalogue, stock levels, suppliers, and part requests.',
    permissions: [
      'dashboard:view', 'inventory:view', 'inventory:create', 'inventory:edit', 'inventory:manage', 'reports:view',
    ],
  },
  {
    name: 'ACCOUNTANT',
    displayName: 'Accountant / Cashier',
    description: 'Generates invoices, records payments, tracks balances, and exports financial reports.',
    permissions: [
      'dashboard:view', 'customers:view', 'vehicles:view', 'estimates:view',
      'billing:view', 'billing:create', 'billing:edit', 'billing:approve', 'billing:export',
      'reports:view', 'reports:export',
    ],
  },
  {
    name: 'CUSTOMER',
    displayName: 'Customer',
    description: 'Customer portal to book services, track repairs, and approve estimates.',
    permissions: [
      'dashboard:view', 'vehicles:view', 'vehicles:create',
      'appointments:view', 'appointments:create',
      'job_cards:view', 'estimates:view', 'estimates:approve', 'billing:view',
    ],
  },
];

async function main() {
  console.log('Seeding Z3 Automobile Workshop Management System...');

  // 1. Workshop & Branches
  const workshop = await prisma.workshop.upsert({
    where: { code: 'Z3-AUTO-01' },
    update: {},
    create: {
      name: 'Z3 Auto Care India',
      code: 'Z3-AUTO-01',
      gstNumber: '29AAACZ3123F1Z5',
      phone: '+91 80 4123 9000',
      email: 'ops@z3autocare.in',
      address: '100 Feet Road, Koramangala, Bengaluru 560034',
    },
  });

  const branch1 = await prisma.branch.upsert({
    where: { code: 'Z3-BLR-KRM' },
    update: {},
    create: {
      workshopId: workshop.id,
      name: 'Z3 Koramangala Hub',
      code: 'Z3-BLR-KRM',
      city: 'Bengaluru',
      address: '80 Feet Road, Koramangala 4th Block, Bengaluru',
      phone: '+91 80 4123 9001',
      bayCount: 8,
    },
  });

  const branch2 = await prisma.branch.upsert({
    where: { code: 'Z3-BLR-IND' },
    update: {},
    create: {
      workshopId: workshop.id,
      name: 'Z3 Indiranagar Express',
      code: 'Z3-BLR-IND',
      city: 'Bengaluru',
      address: '12th Main, Indiranagar, Bengaluru',
      phone: '+91 80 4123 9002',
      bayCount: 5,
    },
  });

  // 2. Permissions
  const permMap = new Map<string, string>();
  for (const mod of MODULES) {
    for (const act of ACTIONS) {
      const p = await prisma.permission.upsert({
        where: { module_action: { module: mod, action: act } },
        update: {},
        create: { module: mod, action: act, description: `${act} ${mod}` },
      });
      permMap.set(`${mod}:${act}`, p.id);
    }
  }

  // 3. Roles & RolePermissions
  const roleMap = new Map<string, string>();
  for (const r of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description },
      create: { name: r.name, displayName: r.displayName, description: r.description },
    });
    roleMap.set(r.name, role.id);

    for (const permKey of r.permissions) {
      const permId = permMap.get(permKey);
      if (permId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
          update: {},
          create: { roleId: role.id, permissionId: permId },
        });
      }
    }
  }

  // 4. Demo Users for all 9 Roles
  const passwordHash = await bcrypt.hash('password123', 10);

  const usersData = [
    { name: 'Vikram Menon', email: 'superadmin@z3.in', role: 'SUPER_ADMIN', branchId: null, skill: null },
    { name: 'Ananya Rao', email: 'admin@z3.in', role: 'WORKSHOP_ADMIN', branchId: branch1.id, skill: null },
    { name: 'Rajesh Kumar', email: 'manager@z3.in', role: 'WORKSHOP_MANAGER', branchId: branch1.id, skill: null },
    { name: 'Priya Sharma', email: 'advisor@z3.in', role: 'SERVICE_ADVISOR', branchId: branch1.id, skill: null },
    { name: 'Karthik Gowda', email: 'tech@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'Engine & Brakes' },
    { name: 'Suresh Nair', email: 'tech2@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'AC & Electrical' },
    { name: 'Manoj Shetty', email: 'tech3@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'Suspension & Steering' },
    { name: 'Imran Khan', email: 'tech4@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'Body & Paint' },
    { name: 'Prakash Reddy', email: 'tech5@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'Transmission & Clutch' },
    { name: 'Arvind Joshi', email: 'tech6@z3.in', role: 'TECHNICIAN', branchId: branch1.id, skill: 'Diagnostics & Hybrid' },
    { name: 'Deepak Verma', email: 'qc@z3.in', role: 'QUALITY_INSPECTOR', branchId: branch1.id, skill: null },
    { name: 'Meena Iyer', email: 'inventory@z3.in', role: 'INVENTORY_MANAGER', branchId: branch1.id, skill: null },
    { name: 'Arjun Deshmukh', email: 'accountant@z3.in', role: 'ACCOUNTANT', branchId: branch1.id, skill: null },
    { name: 'Rohan Mehta', email: 'customer@z3.in', role: 'CUSTOMER', branchId: branch1.id, skill: null },
  ];

  const userMap = new Map<string, string>();
  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        workshopId: workshop.id,
        branchId: u.branchId,
        name: u.name,
        email: u.email,
        phone: '+91 98450 11223',
        passwordHash,
        skillCategory: u.skill,
      },
    });
    userMap.set(u.email, user.id);

    const roleId = roleMap.get(u.role)!;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId } },
      update: {},
      create: { userId: user.id, roleId },
    });
  }

  // 5. Customers & Vehicles
  const customer1 = await prisma.customer.upsert({
    where: { userId: userMap.get('customer@z3.in')! },
    update: {},
    create: {
      workshopId: workshop.id,
      userId: userMap.get('customer@z3.in')!,
      name: 'Rohan Mehta',
      phone: '+91 98450 22334',
      email: 'customer@z3.in',
      address: 'HSR Layout Sector 2, Bengaluru',
      city: 'Bengaluru',
    },
  });

  const customer2 = await prisma.customer.create({
    data: {
      workshopId: workshop.id,
      name: 'Sneha Kulkarni',
      phone: '+91 99001 44556',
      email: 'sneha.k@example.com',
      address: 'Indiranagar 100ft Road, Bengaluru',
      city: 'Bengaluru',
    },
  });

  const vehicle1 = await prisma.vehicle.upsert({
    where: { registrationNumber: 'KA01MG4821' },
    update: {},
    create: {
      customerId: customer1.id,
      registrationNumber: 'KA01MG4821',
      make: 'Hyundai',
      model: 'Creta SX',
      year: 2022,
      fuelType: 'Diesel',
      color: 'Phantom Black',
      currentOdometer: 42500,
    },
  });

  const vehicle2 = await prisma.vehicle.upsert({
    where: { registrationNumber: 'KA03NC9912' },
    update: {},
    create: {
      customerId: customer2.id,
      registrationNumber: 'KA03NC9912',
      make: 'Maruti Suzuki',
      model: 'Baleno Alpha',
      year: 2021,
      fuelType: 'Petrol',
      color: 'Nexa Blue',
      currentOdometer: 28400,
    },
  });

  // 6. Suppliers & Spare Parts
  const supplier = await prisma.supplier.create({
    data: {
      workshopId: workshop.id,
      name: 'Bosch Auto Parts Distributors',
      phone: '+91 80 2222 3333',
      email: 'orders@boschdist.in',
      address: 'JC Road, Bengaluru',
    },
  });

  const partOilFilter = await prisma.sparePart.upsert({
    where: { sku: 'SP-OIL-001' },
    update: {},
    create: {
      workshopId: workshop.id,
      supplierId: supplier.id,
      sku: 'SP-OIL-001',
      name: 'Synthetic Engine Oil (5W-30) 4L',
      category: 'Lubricants',
      stockQty: 24,
      minStockQty: 8,
      costPrice: 1850,
      sellingPrice: 2450,
      unit: 'can',
    },
  });

  const partBrakePad = await prisma.sparePart.upsert({
    where: { sku: 'SP-BRK-002' },
    update: {},
    create: {
      workshopId: workshop.id,
      supplierId: supplier.id,
      sku: 'SP-BRK-002',
      name: 'Front Ceramic Brake Pads Set',
      category: 'Brakes',
      stockQty: 3, // Low stock!
      minStockQty: 6,
      costPrice: 2100,
      sellingPrice: 2950,
      unit: 'set',
    },
  });

  const partAcFilter = await prisma.sparePart.upsert({
    where: { sku: 'SP-AC-003' },
    update: {},
    create: {
      workshopId: workshop.id,
      supplierId: supplier.id,
      sku: 'SP-AC-003',
      name: 'HEPA Cabin AC Filter',
      category: 'AC & Cooling',
      stockQty: 14,
      minStockQty: 5,
      costPrice: 450,
      sellingPrice: 780,
      unit: 'pcs',
    },
  });

  const extraParts = [
    { sku: 'SP-FLT-004', name: 'OEM Engine Oil Filter', category: 'Engine', stockQty: 18, minStockQty: 6, costPrice: 220, sellingPrice: 380, unit: 'pcs' },
    { sku: 'SP-FLT-005', name: 'Engine Air Filter Element', category: 'Engine', stockQty: 4, minStockQty: 6, costPrice: 340, sellingPrice: 550, unit: 'pcs' },
    { sku: 'SP-BAT-006', name: 'Amaron 12V 45Ah Car Battery', category: 'Electrical', stockQty: 5, minStockQty: 3, costPrice: 3800, sellingPrice: 4650, unit: 'pcs' },
    { sku: 'SP-CLU-007', name: 'Clutch Plate & Pressure Kit', category: 'Transmission', stockQty: 2, minStockQty: 4, costPrice: 4200, sellingPrice: 5800, unit: 'kit' },
    { sku: 'SP-AC-008', name: 'R134a AC Refrigerant Gas (1kg)', category: 'AC & Cooling', stockQty: 9, minStockQty: 4, costPrice: 650, sellingPrice: 1100, unit: 'can' },
    { sku: 'SP-SPK-009', name: 'Iridium Spark Plug Set (4 pcs)', category: 'Engine', stockQty: 12, minStockQty: 5, costPrice: 950, sellingPrice: 1450, unit: 'set' },
    { sku: 'SP-WPR-010', name: 'Frameless Wiper Blade Pair', category: 'Accessories', stockQty: 3, minStockQty: 5, costPrice: 380, sellingPrice: 650, unit: 'pair' },
  ];
  for (const ep of extraParts) {
    await prisma.sparePart.upsert({
      where: { sku: ep.sku },
      update: {},
      create: { workshopId: workshop.id, supplierId: supplier.id, ...ep },
    });
  }

  // 7. Canned Jobs (Instant Estimate Builder)
  await prisma.cannedJob.create({
    data: {
      workshopId: workshop.id,
      name: 'Periodic Maintenance Service (10,000 km)',
      description: 'Engine oil, oil filter, air filter check, brake cleaning, and 25-point inspection.',
      category: 'Periodic Service',
      items: {
        create: [
          { itemType: 'PART', name: 'Synthetic Engine Oil (5W-30) 4L', quantity: 1, unitPrice: 2450 },
          { itemType: 'PART', name: 'HEPA Cabin AC Filter', quantity: 1, unitPrice: 780 },
          { itemType: 'LABOUR', name: 'Periodic Service Labour', quantity: 1, unitPrice: 1200 },
        ],
      },
    },
  });

  await prisma.cannedJob.create({
    data: {
      workshopId: workshop.id,
      name: 'AC Gas & Cooling Overhaul',
      description: 'AC refrigerant top-up, compressor oil check, and condenser cleaning.',
      category: 'AC Service',
      items: {
        create: [
          { itemType: 'SERVICE', name: 'R134a AC Gas & Vacuuming', quantity: 1, unitPrice: 1600 },
          { itemType: 'PART', name: 'HEPA Cabin AC Filter', quantity: 1, unitPrice: 780 },
          { itemType: 'LABOUR', name: 'AC Diagnostics & Labour', quantity: 1, unitPrice: 800 },
        ],
      },
    },
  });

  // 8. Appointments
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.appointment.create({
    data: {
      branchId: branch1.id,
      customerId: customer2.id,
      vehicleId: vehicle2.id,
      serviceType: 'AC Service',
      scheduledDate: tomorrow,
      timeSlot: '10:00 AM - 11:00 AM',
      status: 'CONFIRMED',
      notes: 'AC cooling drops in afternoon traffic.',
    },
  });

  // 9. Active Job Cards (showing 9-stage workflow, delay alert, and additional repair request)
  const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);

  const job1 = await prisma.jobCard.upsert({
    where: { jobNumber: 'JC-2026-1001' },
    update: {},
    create: {
      jobNumber: 'JC-2026-1001',
      branchId: branch1.id,
      customerId: customer1.id,
      vehicleId: vehicle1.id,
      advisorId: userMap.get('advisor@z3.in'),
      technicianId: userMap.get('tech@z3.in'),
      bayNumber: 'Bay 2',
      currentStage: 'ADDITIONAL_REPAIR_REQUIRED',
      odometerIn: 42500,
      fuelLevel: '60%',
      complaints: 'Squeaking noise from front brakes and periodic 40k service due.',
      existingDamages: 'Minor scratch on rear left bumper.',
      priority: 'HIGH',
      stageEnteredAt: threeHoursAgo,
      estimatedCompletion: new Date(Date.now() + 2 * 60 * 60 * 1000),
      isDelayed: true,
      delayReason: 'Waiting > 2 hrs for customer one-tap approval on front brake pads.',
      stageLogs: {
        create: [
          { stage: 'VEHICLE_RECEIVED', changedById: userMap.get('advisor@z3.in'), notes: 'Vehicle checked in at Bay 2' },
          { stage: 'INITIAL_INSPECTION', changedById: userMap.get('advisor@z3.in'), notes: '25-point inspection completed' },
          { stage: 'ESTIMATE_PREPARED', changedById: userMap.get('advisor@z3.in'), notes: 'Periodic service estimate sent' },
          { stage: 'REPAIR_IN_PROGRESS', changedById: userMap.get('tech@z3.in'), notes: 'Started oil & filter change' },
          { stage: 'ADDITIONAL_REPAIR_REQUIRED', changedById: userMap.get('tech@z3.in'), notes: 'Front brake pads worn 90%' },
        ],
      },
      inspectionItems: {
        create: [
          { category: 'Brakes', itemName: 'Front Brake Pads', status: 'REPLACE', notes: '2mm remaining' },
          { category: 'Engine', itemName: 'Engine Oil & Filter', status: 'ATTENTION', notes: 'Due for 40k change' },
          { category: 'Battery', itemName: '12V Battery Health', status: 'OK', notes: '12.6V' },
        ],
      },
      estimates: {
        create: {
          version: 1,
          labourTotal: 1200,
          partsTotal: 3230,
          serviceTotal: 0,
          discount: 0,
          taxRate: 18,
          taxAmount: 797.4,
          grandTotal: 5227.4,
          status: 'APPROVED',
          approvedAt: threeHoursAgo,
          items: {
            create: [
              { itemType: 'PART', sparePartId: partOilFilter.id, description: 'Synthetic Engine Oil (5W-30) 4L', quantity: 1, unitPrice: 2450, totalPrice: 2450 },
              { itemType: 'PART', sparePartId: partAcFilter.id, description: 'HEPA Cabin AC Filter', quantity: 1, unitPrice: 780, totalPrice: 780 },
              { itemType: 'LABOUR', description: 'Periodic Service Labour', quantity: 1, unitPrice: 1200, totalPrice: 1200 },
            ],
          },
        },
      },
      additionalRequests: {
        create: {
          title: 'Front Ceramic Brake Pads Replacement',
          description: 'Front brake pads are worn down to 2mm. Recommend immediate replacement to prevent rotor damage.',
          estimatedCost: 2950,
          status: 'PENDING',
        },
      },
    },
  });

  // Historical service records for Repeat Repair Detection on vehicle1
  await prisma.serviceHistory.create({
    data: {
      vehicleId: vehicle1.id,
      jobNumber: 'JC-2026-0842',
      serviceDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      odometer: 39800,
      complaints: 'Squeaking noise from front brakes',
      workPerformed: 'Brake caliper cleaning and pad adjustment',
      partsReplaced: 'Brake Cleaner Spray',
      totalCost: 950,
    },
  });

  // Notifications
  await prisma.notification.create({
    data: {
      userId: userMap.get('customer@z3.in')!,
      title: 'Additional Repair Approval Needed',
      message: 'Technician found worn front brake pads on KA01MG4821. Tap to review and approve ₹2,950.',
      type: 'APPROVAL',
      link: `/track/${job1.trackingToken}`,
    },
  });

  await prisma.notification.create({
    data: {
      userId: userMap.get('manager@z3.in')!,
      title: 'Bay-Idle Alert: Bay 2 (JC-2026-1001)',
      message: 'KA01MG4821 has been waiting > 2 hours for customer approval.',
      type: 'DELAY',
      link: '/jobs',
    },
  });

  // Audit Log
  await prisma.auditLog.create({
    data: {
      workshopId: workshop.id,
      userId: userMap.get('advisor@z3.in'),
      action: 'CREATE_JOB_CARD',
      entity: 'JobCard',
      entityId: job1.id,
      details: 'Created job card JC-2026-1001 for KA01MG4821',
    },
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
