FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run generate -w @dealdrop/db
