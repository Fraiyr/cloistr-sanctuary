# Build stage
FROM node:22.23.3-alpine AS builder

WORKDIR /app

# Install git (needed for git dependencies) and pnpm
RUN apk add --no-cache git && corepack enable && corepack prepare pnpm@10.29.3 --activate

# Copy package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

# Install dependencies
RUN pnpm install --frozen-lockfile || pnpm install

# Copy source
COPY . .

# Build identity for /version.json (@cloistr/vite-config buildVersionPlugin).
# The kaniko template passes the CI_* values as build-args. CI=true makes the
# build refuse to finish when it cannot name its commit, as a CI job would;
# declared after the install because it also changes how pnpm installs.
# A local `docker build` without them: pass --build-arg CI= to build anyway.
ARG CI=true
ARG CI_COMMIT_SHA
ARG CI_COMMIT_REF_NAME
ARG CI_PIPELINE_ID

# Build
RUN pnpm build

# Production stage
FROM nginxinc/nginx-unprivileged:alpine

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy config template — the base image's entrypoint runs envsubst on files
# in /etc/nginx/templates/ before starting nginx
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Startup guard: refuse to start without a valid CLOISTR_APP_URL. The file is
# executable in git, and COPY keeps that mode.
COPY docker/05-require-app-url.sh /docker-entrypoint.d/05-require-app-url.sh

# Runtime addresses, written into /config.js at container start. Deliberately
# EMPTY: every deployment must set them (cloistr-config does for production).
# A default here once meant a staging deployment that missed one silently sent
# people to production. They are declared, not omitted, because the base image
# only substitutes variables that exist; an undeclared one would be served as
# the literal text ${CLOISTR_...}.
ENV CLOISTR_RELAY_URL= \
    CLOISTR_SIGNER_URL= \
    CLOISTR_BLOSSOM_URL= \
    CLOISTR_DISCOVERY_URL= \
    CLOISTR_APP_URL= \
    CLOISTR_ENVIRONMENT= \
    CLOISTR_BASE_DOMAIN= \
    CLOISTR_SVC_SPACE= \
    CLOISTR_SVC_TASKS= \
    CLOISTR_SVC_PAGES= \
    CLOISTR_SVC_STASH= \
    CLOISTR_SVC_EMAIL= \
    CLOISTR_SVC_VAULT= \
    CLOISTR_SVC_ME= \
    CLOISTR_SVC_RELAY= \
    CLOISTR_SVC_DISCOVER= \
    CLOISTR_CSP_HEADER=Content-Security-Policy-Report-Only \
    NGINX_ENVSUBST_FILTER=^CLOISTR_

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
