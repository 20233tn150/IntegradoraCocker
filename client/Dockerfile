# ===== Dependencias =====
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ===== Pruebas: vitest (el pipeline construye hasta aquí con --target test) =====
FROM deps AS test
COPY . .
RUN npm test

# ===== Compilar =====
FROM deps AS build
COPY . .
# Ruta pública de la app y ruta de la API (las fija el docker-compose según el ambiente).
#   VITE_BASE=/ecochain-test/   VITE_API_URL=/ecochain-test-api
# Si VITE_API_URL queda vacío, la app usa "<VITE_BASE>api".
ARG VITE_BASE=/
ARG VITE_API_URL=
ENV VITE_BASE=$VITE_BASE VITE_API_URL=$VITE_API_URL
RUN npm run build

# ===== Servir =====
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
