FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi

FROM node:22-alpine
ENV NODE_ENV=production PORT=5000
WORKDIR /app
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
RUN mkdir -p /app/certs && chmod 0755 /app/certs
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
RUN chmod 0755 /app/certs && chmod 0644 /app/certs/rds-global-bundle.pem
USER node
RUN node -e "require('node:tls').createSecureContext({ca: require('node:fs').readFileSync('/app/certs/rds-global-bundle.pem')})"
EXPOSE 5000
CMD ["node", "src/server.js"]
