FROM node:lts-alpine as build
WORKDIR /build
COPY . .
RUN npm ci
RUN npx prisma generate
RUN npm run compile

FROM node:lts-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY --from=build /build/dist ./dist
COPY --from=build /build/prisma ./prisma
COPY --from=build /build/prisma.config.ts ./
COPY --from=build /build/tsconfig.json ./
EXPOSE 8080
CMD [ "node", "--inspect=0.0.0.0", "dist/server/index.js" ]