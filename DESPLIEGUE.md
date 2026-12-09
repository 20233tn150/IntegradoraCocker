# Despliegue de EcoChain en EC2

Guía completa para montar el proyecto en la instancia EC2 del equipo, con Jenkins,
Docker, el MySQL compartido, el proxy inverso con HTTPS (DuckDNS + Certbot) y los
**dos pipelines** (test y prod) que exige la rúbrica.

---

## 1. Arquitectura general

```
                        Grupo de seguridad (únicos puertos abiertos)
                        ┌──────────────────────────────────────────┐
                        │  22  SSH                                 │
                        │  8080 Jenkins (webhooks de GitHub)       │
                        │  80   HTTP  → Certbot (ACME HTTP-01)     │
                        │  443  HTTPS → proxy inverso (nginx)      │
                        │  3306 MySQL (solo interno/uso del equipo)│
                        └──────────────────────────────────────────┘

Internet ──443──▶ nginx (host) ──┬── /ecochain/       → 127.0.0.1:8091 (frontend test)
                                 ├── /ecochain-api/   → backend test
                                 ├── /                → 127.0.0.1:8092 (frontend prod)
                                 └── /api/            → backend prod

Contenedores:
  • MySQL único (compartido por los 3 proyectos): ecochain_test | ecochain_prod | ...
  • EcoChain test : frontend (8091 loopback) + backend + db-init (crea ecochain_test)
  • EcoChain prod : frontend (8092 loopback) + backend + db-init (crea ecochain_prod)
```

Ideas clave:

- **Un solo dominio** (DuckDNS) para los 3 proyectos del equipo; cada uno ocupa un
  prefijo de ruta. Por eso el frontend usa **rutas relativas** (`vite base: './'`,
  `BASE = 'api'`, manifest/sw relativos): funciona en la raíz o bajo cualquier prefijo.
- **Un solo contenedor MySQL** para todo el equipo; cada proyecto/entorno tiene su
  propia base de datos (`ecochain_test`, `ecochain_prod`).
- **Los puertos de los contenedores nunca se publican** salvo en loopback
  (`127.0.0.1:8091/8092`), de modo que solo el proxy inverso del host los expone con
  HTTPS. Esto cumple la regla de la clase: *los puertos 80 y 443 son los únicos de
  entrada*.

---

## 2. Preparación del EC2

```bash
# Conectarte por SSH (puerto 22)
ssh -i tu-key.pem ubuntu@<ip-del-ec2>

# Actualizar e instalar dependencias
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw

# Docker + plugin de compose
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# Java 17 (para correr Maven localmente si hace falta; los pipelines usan contenedores)
sudo apt install -y openjdk-17-jdk

# Firewall (el grupo de seguridad de AWS ya filtra, pero refuerza aquí)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 8080/tcp
sudo ufw enable
```

### 2.1 Jenkins

```bash
# Docker es la forma más fácil de instalar Jenkins con el plugin de Docker
sudo docker run -d --name jenkins \
  -p 127.0.0.1:8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --restart unless-stopped \
  jenkins/jenkins:lts-jdk17
```

> El puerto 8080 **debe estar abierto en el grupo de seguridad** para que los
> *webhooks* de GitHub lleguen a Jenkins (si lo bloquean, los pipelines no se
> disparan). Para acceso público se recomienda ponerlo detrás de una ruta del proxy
> inverso con autenticación; si queda directo, al menos restringe el origen a las
> IPs de GitHub.

Primera vez: obtener la contraseña inicial

```bash
sudo docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Instala los plugins: **Git, GitHub, Pipeline, Docker Pipeline, Credentials Binding**.

### 2.2 MySQL compartido (único contenedor para los 3 proyectos)

```bash
sudo docker run -d --name mysql-compartido \
  -e MYSQL_ROOT_PASSWORD='<clave-root-secreta>' \
  -p 127.0.0.1:3306:3306 \
  -v mysql_data:/var/lib/mysql \
  --restart unless-stopped \
  mysql:8 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

> El 3306 **no** se expone al mundo: solo loopback (el grupo de seguridad lo permite
> solo para uso del equipo). Cada proyecto crea sus bases con el servicio `db-init`
> de su compose (ver §5).

---

## 3. Dominio DuckDNS + HTTPS con Certbot

1. Crea un subdominio en [duckdns.org](https://www.duckdns.org) (ej.
   `tuequipo.duckdns.org`) apuntando a la IP pública del EC2.
2. Instala Certbot en el host (no en contenedor, necesita el puerto 80):

```bash
sudo apt install -y certbot python3-certbot-nginx
# El certificado se emite después de tener nginx sirviendo el dominio (§4),
# o de forma previa con un servidor temporal:
sudo certbot certonly --standalone -d tuequipo.duckdns.org
```

3. La renovación automática usa el reto HTTP-01 por el **puerto 80**: si lo cierras
   en el grupo de seguridad, el sitio HTTPS se cae al caducar el certificado.
   Verifica el timer: `sudo systemctl status certbot.timer`.

---

## 4. Proxy inverso (nginx en el host)

Ejemplo en [`deploy/nginx-ecochain.conf`](deploy/nginx-ecochain.conf). Instálalo en
`/etc/nginx/sites-available/` y actívalo:

```bash
sudo ln -s /etc/nginx/sites-available/ecochain.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
# Emitir/renewar el certificado apuntando a este vhost:
sudo certbot --nginx -d tuequipo.duckdns.org
```

Rutas sugeridas para el equipo (ajusta los prefijos a los tuyos):

| Ruta                | Destino                      | Entorno |
|---------------------|------------------------------|---------|
| `/`                 | `127.0.0.1:8092` frontend    | prod    |
| `/api/`             | backend prod (interno)       | prod    |
| `/ecochain/`        | `127.0.0.1:8091` frontend    | test    |
| `/ecochain/api/`    | backend test (interno)       | test    |

> `APP_CORS_ALLOWED_ORIGINS` debe incluir el dominio HTTPS final
> (`https://tuequipo.duckdns.org`) si algún frontend consume la API desde otro origen;
> en el flujo normal (mismo origen vía proxy) no hace falta.

---

## 5. Credenciales de Jenkins (nunca en el repo)

**Manage Jenkins → Credentials → System → Global credentials**:

| ID                        | Tipo     | Valor ejemplo                    | Uso |
|---------------------------|----------|----------------------------------|-----|
| `ecochain-db-host`        | Secret   | `host.docker.internal` o `mysql-compartido` | Host del MySQL compartido |
| `ecochain-db-user`        | Secret   | `root` (o el usuario del equipo) | Usuario de BD |
| `ecochain-db-password`    | Secret   | clave del MySQL                  | Contraseña de BD |
| `ecochain-seed-admin`     | Secret   | contraseña del SuperAdmin demo   | Semilla `admin@ecochain.mx` |
| `ecochain-seed-operador`  | Secret   | contraseña del Operador demo     | Semilla `operador@ecochain.mx` |

> Los Jenkinsfiles ya referencian estos IDs con `credentials('...')`. El compose
> **falla rápido** (`${VAR:?mensaje}`) si falta alguna variable: es intencional para
> que nunca se despliegue un entorno con credenciales incompletas.
> En producción, cambia las contraseñas semilla desde este panel (los valores del
> código son solo *defaults* de desarrollo local, documentados en `.env.example`).

---

## 6. Los dos pipelines

Cada proyecto tiene **dos pipelines**: uno para **test** (rama `develop`) y uno para
**prod** (rama `prod`).

### 6.1 Crear los jobs

1. **New Item → Pipeline** → nombre `ecochain-test`
   - Pipeline definition: *Pipeline script from SCM*
   - SCM: Git → `https://github.com/20233tn150/IntegradoraCocker.git`
   - Branch: `*/develop` · Script Path: `Jenkinsfile.test`
   - Build Triggers: **GitHub hook trigger for GITScm polling**
2. **New Item → Pipeline** → nombre `ecochain-prod`
   - Mismo SCM, Branch: `*/prod` · Script Path: `Jenkinsfile.prod`
   - Trigger: GitHub hook (o ejecución manual, según acuerde el equipo)

### 6.2 Qué hace cada uno

| Etapa | `Jenkinsfile.test` (develop) | `Jenkinsfile.prod` (prod) |
|-------|------------------------------|---------------------------|
| Checkout | rama develop | rama prod |
| Pruebas backend | `mvn test` en contenedor Maven (33 pruebas) | re-ejecuta `mvn test` |
| Pruebas frontend | `npm ci && npm test && npm run build` | re-ejecuta lo mismo |
| Imágenes | `docker compose -f docker-compose.test.yml build` | `docker-compose.prod.yml build` |
| Despliegue | compose test → DB `ecochain_test`, puerto 8091 | compose prod → DB `ecochain_prod`, puerto 8092 |
| Limpieza | `docker system prune` (>48h) | igual |

Las credenciales llegan por `environment { ... credentials('id') }`, jamás en texto
plano dentro del Jenkinsfile.

### 6.3 Conectar el MySQL compartido a las redes de cada entorno

Los compose usan redes fijas `ecochain-test-net` / `ecochain-prod-net`. Conecta el
contenedor MySQL compartido a ambas una sola vez:

```bash
sudo docker network connect ecochain-test-net mysql-compartido
sudo docker network connect ecochain-prod-net mysql-compartido
```

Y usa `DB_HOST=mysql-compartido` en la credential `ecochain-db-host`. (Alternativa:
si prefieres publicar el 3306 solo en loopback del host, usa
`DB_HOST=host.docker.internal`; los compose ya incluyen el `extra_hosts` necesario.)

---

## 7. Flujo de ramas (obligatorio)

```
main ──▶ develop ──[PR]──▶ test ──[PR]──▶ prod
```

1. `main` es la rama estable/producción previa.
2. Todo el desarrollo se hace en **`develop`** (los commits viven aquí). Cada
   push/PR hacia `develop` dispara **`ecochain-test`**.
3. Cuando develop está verde, se abre **PR `develop` → `test`**. La rama `test`
   refleja lo aprobado para QA en el entorno de test.
4. Cuando QA aprueba, se abre **PR `test` → `prod`** y se dispara
   **`ecochain-prod`**.

En GitHub: **Pull requests → New pull request**, añadir revisores del equipo y
esperar los checks de Jenkins antes de mergear.

---

## 8. Webhooks de GitHub

En el repo: **Settings → Webhooks → Add webhook**

- Payload URL: `http://<ip-del-ec2>:8080/github-webhook/`
- Content type: `application/json`
- Events: **Just the push event** (y/o "Send me everything" para PRs)
- Secret: opcional (si lo usas, configúralo igual en Jenkins)

Con esto, cada push a `develop` o `prod` lanza el pipeline correspondiente
(los jobs ya tienen el *GitHub hook trigger* habilitado en §6.1).

---

## 9. Checklist final

- [ ] Grupo de seguridad: solo 22, 8080, 80, 443, 3306.
- [ ] Jenkins accesible y con los 5 credentials creados.
- [ ] MySQL compartido corriendo y conectado a `ecochain-test-net` y `ecochain-prod-net`.
- [ ] Dominio DuckDNS apuntando al EC2 y Certbot renovando (timer activo).
- [ ] nginx sirviendo HTTPS con las rutas del equipo.
- [ ] Jobs `ecochain-test` (develop) y `ecochain-prod` (prod) creados con webhooks.
- [ ] PR `develop → test` y `test → prod` abiertos/mergados según el flujo.
- [ ] Ambos entornos responden en HTTPS y las credenciales NO están en el repo.
