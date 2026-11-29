FROM oven/bun:1 AS build

ARG VERSION=dev
ARG REVISION=dev

ENV NUXT_PUBLIC_VERSION=$VERSION
ENV NUXT_PUBLIC_REVISION=$REVISION

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

FROM oven/bun:1-slim
WORKDIR /app
COPY --from=build /app/.output ./.output
USER bun
EXPOSE 3000/tcp
CMD ["bun", "run", ".output/server/index.mjs"]
