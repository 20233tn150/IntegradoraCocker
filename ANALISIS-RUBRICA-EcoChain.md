# 📊 Análisis del proyecto EcoChain vs. Rúbrica

> **Fecha del análisis:** 2026-12-03
> **Rúbrica usada:** `Criterios de evaluación - Proyecto Integrador.md`
> **Alcance:** código completo de `client/` (React + Vite + Nginx), `service/` (Spring Boot 3), `docker-compose.yml`, historial de git y estructura del repo.

---

## Resumen ejecutivo

| Bloque | Cumple | Parcial | No cumple |
|---|---|---|---|
| GENERALES | 5 | 1 | 2 |
| Pipelines / despliegue / infra | 0 | 2 | 6 |
| En materia | 0 | 1 | 1 |
| Opcional (PWA) | 0 | 0 | 1 |
| NO FUNCIONALES | 1 | 0 | 4 |
| CLÁUSULAS | 2 | 3 | 2 |

**Veredicto:** el producto funcional (módulos, roles, UI, API) está sólido, pero **la parte de infraestructura/DevOps está casi vacía**: sin pipelines, sin IaC, sin HTTPS, sin ramas de despliegue y sin historial creíble. Eso es la mayor parte de la rúbrica.

---

## 📋 GENERALES

| Requerimiento | Estado | Evidencia / Qué falta |
|---|---|---|
| Objetivo alcanzable que resuelve una problemática | ✅ **Cumple** | EcoChain: auditoría de merma con KPIs, costo y reciclaje. Objetivo claro y acotado en el README. |
| Backend + frontend + base de datos | ✅ **Cumple** | Spring Boot 3 (`service/`) + React/Vite (`client/`) + MySQL 8. |
| Montado en AWS dentro de un EC2 | ❌ **No cumple** | Cero evidencia en el repo: sin IaC, sin scripts de despliegue, sin configuración AWS. |
| Contexto de seguridad [1] | ⚠️ **Parcial** | ✅ Login, tokens de sesión con expiración de 12 h (`AuthService`), BCrypt, validación de roles con `@RequiereRol` + `AuthInterceptor`, validación de datos (`jakarta.validation`). ❌ CORS en `@CrossOrigin(origins = "*")` en todos los controllers, contraseñas demo hardcodeadas (`admin123`), sin rate-limiting. |
| Módulos funcionales repartidos por roles | ✅ **Cumple** | 4 módulos (Panel, Registro, Catálogos, Envíos) repartidos entre Administrador y Operador, validados también en el frontend (`App.jsx`). |
| Al menos un usuario **SuperAdmin** con CRUDs de catálogos principales | ❌ **No cumple** | Solo existen roles `ADMINISTRADOR` y `OPERADOR` (`UsuarioInitializer.java`). **No hay rol SUPERADMIN ni CRUD de usuarios.** |
| Mínimo 2 roles | ✅ **Cumple** | ADMINISTRADOR y OPERADOR. |
| Interfaz funcional y atractiva [2] | ✅ **Cumple** | UI cuidada: sidebar responsive, skeletons, paginación, gráficas SVG propias, ~2150 líneas de CSS. |

---

## 🚀 Pipelines, despliegue e infraestructura

| Requerimiento | Estado | Evidencia / Qué falta |
|---|---|---|
| Pipelines de test y prod en los 3 proyectos | ❌ **No cumple** | No existe ningún `Jenkinsfile` ni `.github/workflows` en el repo. Además **no hay ni un solo test** (JUnit ni Vitest). |
| Pipelines y webhooks correctamente configurados | ❌ **No cumple** | Nada que configurar aún; falta crear los pipelines y registrar los webhooks en GitHub. |
| IaC correcto y bien configurado [3] | ❌ **No cumple** | Sin Terraform/Ansible/CloudFormation. Existen Dockerfiles y `docker-compose.yml` ✅, pero falta `Jenkinsfile` y `.env`. |
| HTTP en EC2 **sin salida a internet** por el host | ❌ **No cumple** | Sin configuración de security group ni de host. |
| Dominio DuckDNS apuntando al EC2 | ❌ **No cumple** | No hay registro de dominio en el repo. |
| Entorno para certbot (renovación SSL) | ❌ **No cumple** | No existe. |
| Proxy inverso + HTTPS | ⚠️ **Parcial** | `client/nginx.conf` ya hace proxy inverso de `/api/` al backend ✅, pero **solo escucha en el puerto 80, sin TLS**. |
| Accesibles por dominio y HTTPS [5] | ❌ **No cumple** | Todo corre por HTTP en localhost. |

### En materia

| Requerimiento | Estado | Evidencia |
|---|---|---|
| EC2 con Jenkins, Docker, git | ❌ **No cumple** | Sin evidencia en el repo. |
| Los 3 proyectos montados con docker en EC2 | ⚠️ **Parcial** | Docker compose + Dockerfiles funcionan ✅, pero sin despliegue en EC2. **Nota:** solo hay 2 proyectos (`client` y `service`); la rúbrica habla de **3** — falta aclarar cuál es el tercero. |

---

## ⭐ Opcional (puntos extra)

| Requerimiento | Estado | Qué falta |
|---|---|---|
| PWA instalable + modo offline visible [6] | ❌ **No cumple** | No hay `manifest.json` ni service worker. |

---

## 📜 NO FUNCIONALES

| # | Criterio | Estado | Detalle |
|---|---|---|---|
| 1 | Todo bajo HTTPS | ❌ | Solo HTTP (puerto 80). |
| 2 | No reciclar proyectos pasados | ✅* | Repo nuevo (nov 2026), no detectado. *No verificable solo con el código.* |
| 3 | Historial creíble de desarrollo | ❌ | **Solo 2 commits**: el primero sube todo de golpe (9,796 líneas) y el segundo es cosmético. Se ve como "entregado de una vez", no como desarrollo incremental. |
| 4 | Respetar el flujo de despliegue [7] | ❌ | **Solo existe la rama `main`**. Falta `develop` → PR → `test` → PR → `prod`. |
| 5 | Credenciales como "credentials" en Jenkins | ❌ | Sin Jenkins. Además hay secretos en texto plano: `root/root` en `docker-compose.yml` y `application.properties`, `admin123` en código. |

---

## 🔎 CLÁUSULAS

| Cláusula | Estado | Detalle |
|---|---|---|
| [1] Seguridad integral | ⚠️ | Login ✅, validación de datos ✅, roles/permisos ✅, tokens ✅. Peligros: CORS `*`, secretos en el repo, sin HTTPS. |
| [2] Diseño consistente y usable | ✅ | Navegación de un clic por módulo, estados de carga, mensajes de error claros. |
| [3] Dockerfiles, Jenkinsfile, docker-compose, .env | ⚠️ | Dockerfiles ✅, docker-compose ✅, **Jenkinsfile ❌**, **.env ❌** (ni siquiera hay `.env.example`). |
| [4] Solo puertos 8080 (Jenkins), 80, 443 y 3306 expuestos | ❌ | `docker-compose.yml` publica **`8080:8080` del backend en el host** — colisiona con Jenkins y viola la regla. El backend debe quedar **interno** (solo lo consume Nginx). Puerto 3306 publicado: permitido como "único 3306", pero ojo con exponer MySQL a internet. |
| [5] Una sola config HTTPS vía proxy inverso | ⚠️ | Proxy listo en `nginx.conf`, falta el bloque `listen 443 ssl` + certificados. |
| [6] PWA instalable + modo offline | ❌ | No existe. |
| [7] `main` → `develop` → [PR] → `test` → [PR] → `prod` | ❌ | Solo `main`. |

---

## 🎯 Plan de acción priorizado

### Bloque crítico (sin esto no aprueba)

1. **Ramas y flujo**: crear `develop`, `test`, `prod` desde `main` y trabajar con PRs (cumple NF-4 y cláusula [7]).
2. **Historial creíble**: partir el trabajo en commits incrementales desde ahora (el commit inicial monolítico ya está, pero a partir de aquí todo cambio en su propio commit).
3. **Jenkins + pipelines**: crear un `Jenkinsfile` por proyecto con etapas `test` y `prod`, registrar webhooks en GitHub y mover todas las contraseñas a *credentials* de Jenkins.
4. **HTTPS**: DuckDNS → EC2, certbot y bloque `listen 443 ssl` en el proxy inverso de Nginx (una sola config para las apps).
5. **IaC**: provisionar el EC2 (Jenkins, Docker, git) con Terraform/Ansible.
6. **Puertos**: quitar `ports: "8080:8080"` del backend en `docker-compose.yml` (dejarlo solo en red interna) y revisar el security group: solo 80, 443, 8080 (Jenkins), 3306.
7. **SuperAdmin**: añadir rol `SUPERADMIN` con CRUD de usuarios y de catálogos principales.

### Bloque medio

8. **Tests**: JUnit en `service` (hay `spring-boot-starter-test` sin usar) y Vitest en `client` — sin tests, el pipeline de test no tiene nada que correr.
9. **`.env` / `.env.example`**: sacar `root/root` y `admin123` del código.
10. **CORS**: restringir al dominio real en vez de `*`.

### Puntos extra

11. **PWA**: `manifest.json`, service worker y aviso visible de "estás sin conexión" (cláusula [6]).

### Por aclarar con el instructor

- ¿Cuál es el **tercer proyecto**? La rúbrica exige 3 proyectos con pipeline, y aquí solo hay `client` y `service`.
