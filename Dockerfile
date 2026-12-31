# Build stage
FROM node:22.23.3-alpine AS builder

WORKDIR /app

# Install git (needed for git dependencies) and pnpm
RUN apk add --no-cache git && corepack enable && corepack prepare pnpm@10.29.3 --activate

# Copy source
COPY . .

# Build identity for /version.json (@cloistr/vite-config buildVersionPlugin).
# The kaniko template passes the CI_* values as build-args. CI=true makes the
# build refuse to finish when it cannot name its commit, as a CI job would;
# it also changes how pnpm installs, so the install below runs without it.
# A local `docker build` without them: pass --build-arg CI= to build anyway.
ARG CI=true
ARG CI_COMMIT_SHA
ARG CI_COMMIT_REF_NAME
ARG CI_PIPELINE_ID

# Build. One RUN on purpose: the CI builder (kaniko) stores a copy of what every RUN
# leaves behind, also in stages that are thrown away. So install, build and delete
# the packages in the same RUN.
# /builds on purpose: in CI that folder is mounted from outside the image, and in
# the cluster it is held in memory. The CI builder (kaniko) does not copy mounted
# folders, and the packages never touch the slow disk (one Pages install took
# 19 seconds there against 5 to 12 minutes). Elsewhere it is an ordinary folder.
RUN W=/builds/.image-build && rm -rf $W && mkdir -p $W && cp -a . $W && cd $W && \
    export npm_config_store_dir=$W/.store && \
    { env -u CI pnpm install --frozen-lockfile || env -u CI pnpm install; } && \
    pnpm build && \
    cp -a dist /app/dist && \
    cd /app && rm -rf $W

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
    NGINX_ENVSUBST_FILTER=^CLOISTR_

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
