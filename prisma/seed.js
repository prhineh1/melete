import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../dist/generated/prisma/client.js";

const adapter = new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const { philosopher } = await import("./seeds/philosopher.js");
await prisma.philosopher.createMany({
    data: philosopher 
})

const { era } = await import("./seeds/era.js");
await prisma.era.createMany({
    data: era
})

const { quote } = await import("./seeds/quote.js");
await prisma.quote.createMany({
    data: quote
})

const { school } = await import("./seeds/school.js");
await prisma.school.createMany({
    data: school
})

const { philosopherEra } = await import("./seeds/philosopherEra.js");
await prisma.philosopherEra.createMany({
    data: philosopherEra
})

const { quoteEra } = await import("./seeds/quoteEra.js");
await prisma.quoteEra.createMany({
    data: quoteEra
})

const { philosopherSchool } = await import("./seeds/philosopherSchool.js");
await prisma.philosopherSchool.createMany({
    data: philosopherSchool
})

await prisma.$disconnect();
