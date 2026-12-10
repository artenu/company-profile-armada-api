# Armada CMS production deployment (Windows)

Production follows the ATMS/AMS pattern: immutable releases, a current junction, global PM2,
shared nginx, a pre-deploy backup, health check, and automatic code rollback.

## One-time preparation

Run this once from an Administrator PowerShell:

    cd "D:\ARMADA_SYSTEM\Armada Company Profile\company-profile-armada-api\deploy\windows"
    .\install-server.ps1

Manual prerequisites before the first real deployment:

1. Create the PostgreSQL role and database named armada_cms on local PostgreSQL 17.
2. Fill D:\ARMADA_SYSTEM\ArmadaCMS\config\.env; never commit this file.
3. Point public and split DNS for cms.armada.co.id to this server.
4. Issue the certificate with the existing win-acme flow and place the PEM files in
   C:\nginx\certs using the names from the candidate nginx config.

## Build-only verification

This creates a release but does not connect to production DB or touch PM2/nginx:

    cd D:\ARMADA_SYSTEM\ArmadaCMS\scripts
    .\deploy-release.ps1 -DryRun

## First/next deployment

    cd D:\ARMADA_SYSTEM\ArmadaCMS\scripts
    .\deploy-release.ps1

Order: fetch, build backend/admin, install production dependencies, backup DB/uploads, Drizzle
migrate, smoke test on 127.0.0.1:4301, switch current, PM2, health check, and pm2 save.
A failed post-switch health check restores the previous code release. Database migrations are not
automatically reversed.

## Rollback and backup

    .\rollback.ps1 -List
    .\rollback.ps1
    .\backup.ps1 -Label manual

The persistent upload directory is D:\ARMADA_SYSTEM\ArmadaCMS\uploads; every release contains an
uploads junction to that directory.
