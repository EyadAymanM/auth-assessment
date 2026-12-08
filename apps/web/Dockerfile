# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.6.0 --activate
WORKDIR /app

ARG VITE_API_URL=http://localhost:3001/api
ARG VITE_DEMO_DELAY_MS=600
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_DEMO_DELAY_MS=$VITE_DEMO_DELAY_MS

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/package.json
RUN pnpm install --frozen-lockfile --filter @solis/web...

COPY apps/web ./apps/web
RUN pnpm --filter @solis/web build

FROM nginx:1.27-alpine AS runner
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
