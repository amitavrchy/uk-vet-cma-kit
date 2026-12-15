-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'ADMIN', 'PRACTICE_MANAGER', 'VIEWER');

-- CreateEnum
CREATE TYPE "OwnershipType" AS ENUM ('INDEPENDENT', 'GROUP_OR_NETWORK');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('NONE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('OFFERED', 'NOT_OFFERED', 'REFERRED');

-- CreateEnum
CREATE TYPE "PricingMode" AS ENUM ('SINGLE', 'BY_SPECIES_WEIGHT');

-- CreateEnum
CREATE TYPE "OohArrangement" AS ENUM ('IN_HOUSE', 'OUTSOURCED', 'NONE');

-- CreateEnum
CREATE TYPE "SavingsClaim" AS ENUM ('NONE', 'GENERAL', 'QUANTIFIED');

-- CreateTable
CREATE TABLE "Organisation" (
    "id" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "companyNumber" TEXT,
    "ownershipType" "OwnershipType" NOT NULL DEFAULT 'INDEPENDENT',
    "mainEntityName" TEXT,
    "groupTradingName" TEXT,
    "logoUrl" TEXT,
    "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'NONE',
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPractice" (
    "userId" TEXT NOT NULL,
    "practiceId" TEXT NOT NULL,

    CONSTRAINT "UserPractice_pkey" PRIMARY KEY ("userId","practiceId")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,
    "ip" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invite" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "practiceIds" TEXT[],
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Practice" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "town" TEXT NOT NULL,
    "county" TEXT,
    "postcode" TEXT NOT NULL,
    "openingHours" TEXT,
    "rcvsPracticeId" TEXT,
    "speciesTreated" TEXT[],
    "isMobile" BOOLEAN NOT NULL DEFAULT false,
    "mobilePriceFactors" TEXT,
    "staffQualifications" JSONB NOT NULL DEFAULT '[]',
    "pssAccreditations" JSONB NOT NULL DEFAULT '[]',
    "oohArrangement" "OohArrangement" NOT NULL DEFAULT 'IN_HOUSE',
    "oohProvider" JSONB,
    "priceListPageUrl" TEXT,
    "parasiticidePageUrl" TEXT,
    "carePlanPageUrl" TEXT,
    "practiceInfoPageUrl" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "homepageLinkConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "priceListUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Practice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceItem" (
    "id" TEXT NOT NULL,
    "practiceId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "variant" TEXT NOT NULL DEFAULT '',
    "isStandardOption" BOOLEAN NOT NULL DEFAULT true,
    "status" "ItemStatus" NOT NULL DEFAULT 'NOT_OFFERED',
    "pricingMode" "PricingMode" NOT NULL DEFAULT 'SINGLE',
    "pricePence" INTEGER,
    "bandPrices" JSONB NOT NULL DEFAULT '{}',
    "oohPricePence" INTEGER,
    "oohBandPrices" JSONB NOT NULL DEFAULT '{}',
    "durationMinutes" INTEGER,
    "additionalAnimalPricePence" INTEGER,
    "infoUrl" TEXT,
    "components" JSONB NOT NULL DEFAULT '{}',
    "thirdPartyName" TEXT,
    "thirdPartyUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Parasiticide" (
    "id" TEXT NOT NULL,
    "practiceId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "isOwnBrand" BOOLEAN NOT NULL DEFAULT false,
    "activeIngredients" TEXT[],
    "amount" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "species" TEXT,
    "pricePence" INTEGER,
    "vatPence" INTEGER,
    "additionalChargesPence" INTEGER,
    "additionalChargesDescription" TEXT,
    "unitsSoldLastFy" INTEGER,
    "alwaysShow" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Parasiticide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CarePlan" (
    "id" TEXT NOT NULL,
    "practiceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "species" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "items" JSONB NOT NULL DEFAULT '[]',
    "monthlyPricePence" INTEGER,
    "annualPricePence" INTEGER,
    "contractDurationMonths" INTEGER,
    "autoRenews" BOOLEAN NOT NULL DEFAULT false,
    "noticePeriodDays" INTEGER,
    "cancellationFeesSummary" TEXT,
    "termsUrl" TEXT,
    "includesParasiticides" BOOLEAN NOT NULL DEFAULT false,
    "includedParasiticides" TEXT[],
    "parasiticideAnnualPricePence" INTEGER,
    "parasiticideExampleDescription" TEXT,
    "savingsClaim" "SavingsClaim" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CarePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "practiceId" TEXT,
    "userId" TEXT,
    "actorEmail" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityLabel" TEXT,
    "action" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'ui',
    "changes" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_organisationId_idx" ON "User"("organisationId");

-- CreateIndex
CREATE INDEX "UserPractice_practiceId_idx" ON "UserPractice"("practiceId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Invite_tokenHash_key" ON "Invite"("tokenHash");

-- CreateIndex
CREATE INDEX "Invite_organisationId_idx" ON "Invite"("organisationId");

-- CreateIndex
CREATE INDEX "Invite_email_idx" ON "Invite"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Practice_slug_key" ON "Practice"("slug");

-- CreateIndex
CREATE INDEX "Practice_organisationId_idx" ON "Practice"("organisationId");

-- CreateIndex
CREATE INDEX "PriceItem_practiceId_idx" ON "PriceItem"("practiceId");

-- CreateIndex
CREATE UNIQUE INDEX "PriceItem_practiceId_code_variant_key" ON "PriceItem"("practiceId", "code", "variant");

-- CreateIndex
CREATE INDEX "Parasiticide_practiceId_idx" ON "Parasiticide"("practiceId");

-- CreateIndex
CREATE INDEX "CarePlan_practiceId_idx" ON "CarePlan"("practiceId");

-- CreateIndex
CREATE INDEX "AuditLog_organisationId_createdAt_idx" ON "AuditLog"("organisationId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_practiceId_createdAt_idx" ON "AuditLog"("practiceId", "createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPractice" ADD CONSTRAINT "UserPractice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPractice" ADD CONSTRAINT "UserPractice_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Practice" ADD CONSTRAINT "Practice_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceItem" ADD CONSTRAINT "PriceItem_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Parasiticide" ADD CONSTRAINT "Parasiticide_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarePlan" ADD CONSTRAINT "CarePlan_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

