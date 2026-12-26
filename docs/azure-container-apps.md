# Azure Container Apps deployment

Binzo currently builds the React app and serves its static files from the NestJS backend. The first Azure deployment keeps that shape in one Docker image, so the browser continues to call the same-origin `/api` path. PostgreSQL, Supabase Auth, and Supabase Storage remain on Supabase during this hosting migration.

## Deployment path

```text
Push to main
  -> GitHub Actions builds the frontend and NestJS backend into one Docker image
  -> GitHub Actions pushes the image to Azure Container Registry (ACR)
  -> GitHub Actions updates the Azure Container App to that image
```

The image is tagged with the commit SHA and `main`. The workflow deploys the SHA tag, which makes each deployment traceable to its source commit.

## One-time Azure resources

Create these resources in the same Azure region:

- Resource group
- Azure Container Registry
- Azure Container Apps environment
- Container App named for Binzo, with external ingress enabled
- A system-assigned identity for the Container App, configured to pull from ACR with the `AcrPull` role

The Container App must listen on port `3000`. Its runtime configuration should include `PORT=3000` and the backend settings listed below. Keep ACR admin credentials disabled; the workflow authenticates with GitHub OIDC, and the Container App pulls images with its managed identity.

After the first deployment, add the Container App HTTPS origin plus `/auth/callback` to the Supabase Auth redirect URL allowlist. Google sign-in still uses Supabase Auth in this phase, so the Google OAuth provider’s authorized redirect URI remains the Supabase Auth callback URL.

## GitHub configuration

Create a GitHub environment named `production` and add these **environment variables**:

- `AZURE_CONTAINER_REGISTRY`: ACR resource name, without `.azurecr.io`
- `AZURE_RESOURCE_GROUP`: resource group name
- `VITE_SUPABASE_URL`: current Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: current browser-safe Supabase publishable/anon key

The workflow currently targets the Container App named `containerappbinzo`.

Add these **environment secrets**:

- `AZURE_CLIENT_ID`: application/client ID for the Entra app used by GitHub Actions OIDC
- `AZURE_TENANT_ID`: Entra tenant ID
- `AZURE_SUBSCRIPTION_ID`: Azure subscription ID

Configure a federated credential on that Entra app for this GitHub repository, the `production` environment, and the `repo:<owner>/<repo>:environment:production` subject. Grant the app enough Azure RBAC access to push to the chosen ACR and update the Container App. Avoid long-lived Azure client secrets.

## Container App runtime settings

Set these as Container App secrets or environment variables. Do not put secret values in GitHub variables or this repository.

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (secret)
- `SUPABASE_ANON_KEY` or `SUPABASE_PUBLISHABLE_KEY`
- `JWT_SECRET` (secret)
- `JWT_REFRESH_SECRET` (secret)
- `JWT_EXPIRES_IN` (for example, `15m`)
- `JWT_REFRESH_EXPIRES_IN` (for example, `7d`)
- `OPENAI_API_KEY` (secret)
- `OPENAI_MODEL`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (secret), and `RAZORPAY_WEBHOOK_SECRET` (secret), if payments are enabled
- `FRONTEND_URL`: the Container App HTTPS origin
- `MCP_SERVER_URL`: `https://<container-app-fqdn>/api/ai/mcp`

Do not set `VITE_API_BASE_URL` to a different host for this image: the frontend is built to use `/api` on the same Container App origin.

## Local image build

From the repository root, build with the current Supabase browser configuration:

```powershell
docker build `
  --build-arg VITE_SUPABASE_URL="<supabase-project-url>" `
  --build-arg VITE_SUPABASE_ANON_KEY="<browser-safe-publishable-key>" `
  -t binzo:local .
```

Then run it with backend runtime variables supplied through a local env file:

```powershell
docker run --rm --env-file backend/.env -p 3000:3000 binzo:local
```

The frontend Supabase URL and publishable key are compiled into the browser bundle and are public client configuration. The backend service-role key and other private credentials are runtime-only settings.
