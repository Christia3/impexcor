FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 4000

CMD ["sh", "-c", "node src/db/migrate.js && (if [ \"$SEED_ON_START\" = \"true\" ]; then node src/db/seed.js || true; fi) && node src/server.js"]
