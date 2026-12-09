#!/bin/sh
# Prueba de integración del ambiente ya desplegado: backend + base de datos + seguridad, todo junto.
# Corre dentro de la red del ambiente (el backend no publica puertos), con la imagen curlimages/curl.
# Variables: STAGE, ECOCHAIN_SEED_ADMIN_PASSWORD, ECOCHAIN_SEED_OPERADOR_PASSWORD.
set -eu

API="http://ecochain-${STAGE}-back:8080"
fallo() { echo "FALLÓ: $1"; exit 1; }

login() { # $1 email, $2 password -> imprime el token
  curl -fsS -X POST "$API/api/auth/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p'
}

# 1. El backend arranca y se conecta a MySQL (hasta 2.5 min).
i=0
until curl -fsS "$API/actuator/health" 2>/dev/null | grep -q '"UP"'; do
  i=$((i + 1)); [ "$i" -gt 30 ] && fallo "el backend no quedó arriba"
  sleep 5
done
echo "OK health"

# 2. Sin token, la API protegida responde 401.
codigo=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/dashboard")
[ "$codigo" = "401" ] || fallo "sin token debía dar 401 y dio $codigo"
echo "OK 401 sin token"

# 3. Contraseña incorrecta: 401.
codigo=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"admin@ecochain.mx","password":"incorrecta-xyz"}')
[ "$codigo" = "401" ] || fallo "login con contraseña incorrecta debía dar 401 y dio $codigo"
echo "OK 401 con contraseña incorrecta"

# 4. Login real del SuperAdmin con las credenciales del ambiente.
token=$(login admin@ecochain.mx "$ECOCHAIN_SEED_ADMIN_PASSWORD") || fallo "login del SuperAdmin"
[ -n "$token" ] || fallo "el login del SuperAdmin no devolvió token"
curl -fsS "$API/api/auth/me" -H "Authorization: Bearer $token" | grep -q '"SUPERADMIN"' || fallo "/api/auth/me no devolvió el rol SUPERADMIN"
echo "OK login SuperAdmin"

# 5. Con token, los catálogos vienen de la base de datos.
curl -fsS "$API/api/materiales" -H "Authorization: Bearer $token" | grep -q '^\[' || fallo "GET /api/materiales"
curl -fsS "$API/api/dashboard?anio=$(date +%Y)" -H "Authorization: Bearer $token" >/dev/null || fallo "GET /api/dashboard"
echo "OK catálogos y panel"

# 6. Regla de roles: el Operador no gestiona usuarios.
token_op=$(login operador@ecochain.mx "$ECOCHAIN_SEED_OPERADOR_PASSWORD") || fallo "login del Operador"
[ -n "$token_op" ] || fallo "el login del Operador no devolvió token"
codigo=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/usuarios" -H "Authorization: Bearer $token_op")
[ "$codigo" = "403" ] || fallo "Operador en /api/usuarios debía dar 403 y dio $codigo"
echo "OK permisos por rol"

# 7. Logout invalida el token.
curl -fsS -o /dev/null -X POST "$API/api/auth/logout" -H "Authorization: Bearer $token_op" || fallo "logout"
codigo=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/auth/me" -H "Authorization: Bearer $token_op")
[ "$codigo" = "401" ] || fallo "tras logout /api/auth/me debía dar 401 y dio $codigo"
echo "OK logout"

echo "Pruebas de integración correctas en $STAGE"
