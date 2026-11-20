# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

COPY pianobeauty-web/package.json pianobeauty-web/package-lock.json ./
RUN npm ci

COPY pianobeauty-web/ ./

# Vite embeds these values into the static bundle at build time.
ARG VITE_API_BASE_URL
ARG VITE_SOCKET_IO_URL
ARG VITE_SOCKET_IO_PATH=/socket.io
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_SOCKET_IO_URL=$VITE_SOCKET_IO_URL \
    VITE_SOCKET_IO_PATH=$VITE_SOCKET_IO_PATH

RUN npm run build

FROM nginx:1.27-alpine AS runtime

ENV PORT=8080 \
    NGINX_ENVSUBST_FILTER=PORT

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
