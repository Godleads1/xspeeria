# ADR-113: the test server's front door. Builds the web version of the phone app (pointed at the
# test API, with the TEST strip on every screen) and serves it with Caddy, which also gives HTTPS
# to the API and the console.
#   docker build -f deploy/staging/web.Dockerfile --build-arg API_URL=https://test-api.example.com .

ARG NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da

FROM ${NODE_IMAGE} AS build
ARG API_URL
ENV CI=1 EXPO_PUBLIC_API_URL=${API_URL} EXPO_PUBLIC_TEST_BANNER=1
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages ./packages
COPY mobile ./mobile
COPY admin/package.json ./admin/package.json
# An optional CA file (secret "ca") for builds behind an inspecting proxy; never stored in a layer.
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    test -n "$API_URL" || { echo "API_URL is required" >&2; exit 1; }; \
    npm ci --workspace @xspeeria/mobile --workspace @xspeeria/tokens --include-workspace-root \
      --ignore-scripts --no-audit --no-fund \
 && cd mobile && npx expo export --platform web --output-dir /out

FROM public.ecr.aws/docker/library/caddy:2-alpine
COPY deploy/staging/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /out /srv/app
