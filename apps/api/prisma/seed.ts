import { PrismaClient } from '@prisma/client';
import { buildTemplatePriceItems } from '@cma/shared';

const prisma = new PrismaClient();

async function main() {
  const business = await prisma.business.create({
    data: { legalName: 'Demo Vets Ltd', companyNumber: '00000000', isPartOfGroup: false },
  });
  const practice = await prisma.practice.create({
    data: {
      businessId: business.id,
      slug: 'demo-vets',
      name: 'Demo Vets',
      addressLine1: '1 Example Street',
      town: 'Exampleton',
      postcode: 'EX1 1AA',
      speciesTreated: ['Dog', 'Cat', 'Rabbit'],
    },
  });
  await prisma.priceItem.createMany({
    data: buildTemplatePriceItems().map((i, sortOrder) => ({ ...i, practiceId: practice.id, sortOrder })),
  });
  await prisma.auditLog.create({
    data: { practiceId: practice.id, entityType: 'Practice', entityId: practice.id, action: 'create', changes: [], source: 'seed' },
  });
  console.log(`Seeded practice "${practice.name}" (${practice.id}) with 36 template services.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
