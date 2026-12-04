FROM node:lts-alpine as build
WORKDIR /build
COPY . .
RUN npm ci
RUN npx prisma generate
RUN npm run compile

FROM node:lts-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY static ./static/
COPY prisma ./prisma/
COPY prisma.config.ts ./
RUN npm ci --omit=dev
COPY --from=build /build/dist ./dist
EXPOSE 8080
CMD [ "node", "dist/server/index.js" ]