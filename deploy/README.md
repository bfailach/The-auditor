# Deploying to Google Cloud Run

Nothing in this repository deploys by itself. The deploy workflow runs only when started
by hand from the Actions tab, and only after the one-time setup below.

Project: `the-auditor-518100` · Region: `us-central1`

| Piece | Runs on | Size |
|---|---|---|
| Web app (`apps/web`) | Cloud Run service `auditor-web`, scales to zero, max 2 instances | 1 vCPU, 512 MiB |
| Audit worker (`apps/worker`) | Cloud Run job `audit-worker`, one execution per audit | 2 vCPU, 2 GiB, 15 min timeout, 1 retry |
| Reports, history, queue | Neon Postgres | free plan |
| Images | Artifact Registry repo `auditor`, last 2 versions kept | ~1 GB |

Memory: the prototype measured 0.8 to 1.4 GB peak per audit (worker plus Chromium,
proportional set size) on the sites in the README, so 2 GiB leaves headroom. Re-check
the `peak_memory_mb` column after the first real audits on Cloud Run, where it is read
from the container's own cgroup.

## One-time setup (Bryan, in the Cloud console or with gcloud)

These need your Google account or card. Run them yourself; they are listed so you can
review exactly what gets created.

```bash
PROJECT=the-auditor-518100
REGION=us-central1
gcloud config set project $PROJECT

# 1. Billing must be linked (console), then a $1 budget with 50/90/100% email alerts.

# 2. APIs
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com cloudscheduler.googleapis.com iamcredentials.googleapis.com

# 3. Image repository
gcloud artifacts repositories create auditor --repository-format=docker --location=$REGION

# 4. Service accounts (least privilege)
gcloud iam service-accounts create audit-worker --display-name="Audit worker (job)"
gcloud iam service-accounts create auditor-web  --display-name="Auditor web app"
#    the web app may run that one job, with overrides, and nothing else:
gcloud run jobs add-iam-policy-binding audit-worker --region=$REGION \
  --member=serviceAccount:auditor-web@$PROJECT.iam.gserviceaccount.com \
  --role=roles/run.jobsExecutorWithOverrides     # after the first job deploy

# 5. Secrets (paste the Neon connection string; generate a random salt)
printf '%s' 'postgres://…neon.tech/…?sslmode=require' | gcloud secrets create database-url --data-file=-
openssl rand -hex 32 | tr -d '\n' | gcloud secrets create visitor-salt --data-file=-
for sa in audit-worker auditor-web; do
  gcloud secrets add-iam-policy-binding database-url \
    --member=serviceAccount:$sa@$PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
done
gcloud secrets add-iam-policy-binding visitor-salt \
  --member=serviceAccount:auditor-web@$PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor

# 6. GitHub Actions deploy identity, with Workload Identity Federation (no key file).
#    Follow https://github.com/google-github-actions/auth#workload-identity-federation-through-a-service-account
#    restricted to the repository (id 1501363524). The provider and deployer account
#    names are written into .github/workflows/deploy.yml.

# 7. Database schema (once, from your machine):
DATABASE_URL='postgres://…' npm run db:migrate

# 8. Daily sweep of stuck audits (Cloud Scheduler → a second execution mode of the job):
#    gcloud scheduler jobs create http … (see the hosting plan; optional for the prototype)
```

Then run **Actions → Deploy to Cloud Run → Run workflow**.

## After the first deploy

1. Run an audit and open the job's log. If it says Chromium's sandbox couldn't start, Cloud Run is
   running without it: see [Safety](../README.md#safety). If there is no warning, add
   `AUDITOR_CHROMIUM_SANDBOX=require` to the job so a later change can't turn it off unnoticed.
   This hasn't been checked on Cloud Run.
2. Reports are kept forever by default. To delete old ones, set `REPORT_RETENTION_DAYS` on the
   sweep and schedule it (step 8).

## How the worker is kept away from private networks

* Every connection Chromium makes (all tabs, Lighthouse's included, redirects, images,
  scripts, WebSockets) and every request the worker makes itself goes through a small
  guard proxy inside the job (`packages/core/src/net/guard-proxy.ts`). It resolves the
  name, refuses private, loopback, link-local (169.254.0.0/16, the metadata server),
  carrier-grade NAT and IPv6 private ranges, refuses `metadata.google.internal` and other
  internal names, allows only ports 80 and 443, and then connects to the IP it checked.
* The job's service account can write logs and read the `database-url` secret, and nothing else.
  A process that escaped Chromium could therefore reach the reports database, so keep that
  database to this project only.
* The job has no URL. Only the web app's service account can start it.
