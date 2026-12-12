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

## Automatic deploy (CI/CD)

`.github/workflows/ci-cd.yml` runs lint, builds and tests on every pull request and push to
develop/main. When CI passes on main, a GitHub Actions self-hosted runner on this server runs
`deploy-release.ps1 -Ref <commit>`. The runner only connects out to GitHub: no inbound port.

One-time runner setup (needs admin rights on the GitHub repository):

1. GitHub: Settings > Actions > Runners > New self-hosted runner > Windows x64. Run its
   download commands in D:\actions-runner from an Administrator PowerShell.
2. Register it as a service under the account that owns ArmadaCMS and PM2:

       .\config.cmd --url https://github.com/artenu/company-profile-armada-api --token <TOKEN> `
         --name ARMADA-SRV --labels armada-cms --runasservice `
         --windowslogonaccount "ARMADA-SRV\user" --windowslogonpassword "<password>"

3. The runner must show as Idle on the Runners page. Keep the repository private.
4. Protect main and develop: require a pull request and the "Lint, build & test" check.

The runner uses the scripts in D:\ARMADA_SYSTEM\ArmadaCMS\scripts. After changing anything in
deploy/windows, run install-server.ps1 again to copy the new scripts there.

## Rollback and backup

    .\rollback.ps1 -List
    .\rollback.ps1
    .\backup.ps1 -Label manual

The persistent upload directory is D:\ARMADA_SYSTEM\ArmadaCMS\uploads; every release contains an
uploads junction to that directory.
