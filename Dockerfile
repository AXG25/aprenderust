FROM node:24-alpine AS armar
RUN apk add --no-cache curl zip
WORKDIR /aprenderust
COPY . .
RUN node scripts/empacar.mjs

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=armar /aprenderust/dist/app /usr/share/nginx/html
