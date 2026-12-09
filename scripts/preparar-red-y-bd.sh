#!/bin/sh
# Prepara lo que el ambiente necesita ANTES de levantar los contenedores:
#   1. Su red propia (ecochain-<ambiente>-net) y conecta a ella el proxy y MySQL.
#   2. Su base de datos y su usuario en el MySQL compartido, con permisos solo sobre esa base.
# Es idempotente: se puede ejecutar en cada despliegue.
# Variables: STAGE, DB_NAME, DB_USER, DB_PASSWORD (del .env del ambiente) y MYSQL_ROOT_PASSWORD (credential de Jenkins).
set -eu

: "${STAGE:?Falta STAGE}" "${DB_NAME:?Falta DB_NAME}" "${DB_USER:?Falta DB_USER}"
: "${DB_PASSWORD:?Falta DB_PASSWORD}" "${MYSQL_ROOT_PASSWORD:?Falta MYSQL_ROOT_PASSWORD}"

# Los valores se interpolan en el SQL de abajo: se validan para evitar inyección.
# "case" compara la cadena completa (grep validaría línea por línea y dejaría pasar saltos de línea).
MINUS=abcdefghijklmnopqrstuvwxyz
MAYUS=ABCDEFGHIJKLMNOPQRSTUVWXYZ
DIGITOS=0123456789
case "$STAGE" in test|prod) ;; *) echo "STAGE debe ser test o prod"; exit 1 ;; esac
case "$DB_NAME" in *[!${MINUS}${DIGITOS}_]*) echo "DB_NAME solo admite [a-z0-9_]"; exit 1 ;; esac
case "$DB_USER" in *[!${MINUS}${DIGITOS}_]*) echo "DB_USER solo admite [a-z0-9_]"; exit 1 ;; esac
case "$DB_PASSWORD" in *[!${MINUS}${MAYUS}${DIGITOS}]*) echo "DB_PASSWORD debe ser alfanumérica"; exit 1 ;; esac
[ "${#DB_NAME}" -le 64 ] || { echo "DB_NAME admite máximo 64 caracteres"; exit 1; }
[ "${#DB_USER}" -le 32 ] || { echo "DB_USER admite máximo 32 caracteres"; exit 1; }
[ "${#DB_PASSWORD}" -ge 16 ] || { echo "DB_PASSWORD debe tener 16 caracteres o más"; exit 1; }

RED="ecochain-${STAGE}-net"

docker network inspect "$RED" >/dev/null 2>&1 || docker network create "$RED"
for c in edge-proxy shared-mysql; do
  docker network inspect "$RED" --format '{{range .Containers}}{{.Name}} {{end}}' | grep -qw "$c" \
    || docker network connect "$RED" "$c"
done

# Espera a que MySQL acepte conexiones.
i=0
until docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" shared-mysql mysqladmin ping -uroot --silent >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -gt 30 ] && { echo "MySQL no responde"; exit 1; }
  sleep 2
done

docker exec -i -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" shared-mysql mysql -uroot <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'%' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER '${DB_USER}'@'%' IDENTIFIED BY '${DB_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'%';
FLUSH PRIVILEGES;
SQL
echo "Red $RED y base ${DB_NAME} listas"
