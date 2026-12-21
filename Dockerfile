FROM node:26.15.1-alpine3.24 AS build

WORKDIR /app

# Keep Node 26 LTS and apply Alpine security updates.
RUN apk upgrade --no-cache

COPY package.json package-lock.json ./

RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src

RUN npm run build


FROM node:26.15.1-alpine3.24 AS runtime

ARG MEDIAOPS_BUILD_SHA=unknown
ARG MEDIAOPS_BUILD_CHANNEL=unknown

ENV NODE_ENV=production
ENV MEDIAOPS_BUILD_SHA=${MEDIAOPS_BUILD_SHA}
ENV MEDIAOPS_BUILD_CHANNEL=${MEDIAOPS_BUILD_CHANNEL}

WORKDIR /app

# Apply Alpine security fixes and retain a non-root runtime.
RUN apk upgrade --no-cache

COPY package.json package-lock.json ./

# npm is needed only to install production dependencies. Remove the package-manager
# tooling afterwards so its bundled dependencies are not part of the runtime attack surface.
RUN npm ci --omit=dev \
    && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx

COPY --from=build /app/dist ./dist

RUN mkdir -p /data \
    && chown -R 999:999 /app /data

USER 999:999

ENV MEDIAOPS_DATA_DIR=/data

CMD ["node", "dist/index.js"]
