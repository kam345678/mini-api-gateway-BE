FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache curl tar

ARG MAXMIND_ACCOUNT_ID
ARG MAXMIND_LICENSE_KEY

COPY package*.json ./
RUN npm install

COPY . .

# ดาวน์โหลด GeoLite2 City + ASN มาไว้ที่ /app/geoip
RUN mkdir -p geoip && for db in GeoLite2-City GeoLite2-ASN; do \
      curl -fsSL -u "${MAXMIND_ACCOUNT_ID}:${MAXMIND_LICENSE_KEY}" \
        "https://download.maxmind.com/geoip/databases/${db}/download?suffix=tar.gz" \
      | tar -xz -C geoip --strip-components=1 --wildcards "*/${db}.mmdb"; \
    done && ls -lh geoip

RUN npm run build

EXPOSE 3001
CMD ["npm", "run", "start:prod"]