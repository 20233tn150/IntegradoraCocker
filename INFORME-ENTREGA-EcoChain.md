# 📄 Informe de entrega — EcoChain (Proyecto Integrador)

> **Fecha:** 2026-12-03
> **Generado por:** Asistente de IA (OpenCode) durante la entrega del proyecto
> **Rúbrica usada:** `Criterios de evaluación - Proyecto Integrador.md`
> **Análisis previo:** `ANALISIS-RUBRICA-EcoChain.md`

---

## 1. Lo realizado en esta sesión

Trabajo de cierre sobre el repositorio EcoChain (`client/`, `service/`, `docker-compose*.yml`, `Jenkinsfile*`, `deploy/`, `README.md`).

### 1.1 Archivos creados

| Archivo | Motivo |
|---|---|
| `deploy/nginx-ecochain.conf` | **Faltaba.** El proxy inverso con HTTPS (DuckDNS + Certbot + nginx del host) estaba descrito en `DESPLIEGUE.md` (§4) pero el archivo `deploy/nginx-ecochain.conf` **no existía en el repositorio**, por lo que la rúbrica (cláusula [5]) no tenía evidencia de configuración. Se creó con server blocks para HTTP (redirección + ACME) y HTTPS (443 + TLS + proxy hacia los frontends de test/prod). |

### 1.2 Archivos modificados

| Archivo | Cambio | Motivo |
|---|---|---|
| `docker-compose.yml` | Se **quitó** el `ports` del backend (`127.0.0.1:8080:8080`). | El backend quedó solo en la red interna de Docker (lo consume el nginx del frontend). **Había un conflicto real**: el backend publicaba `127.0.0.1:8080` en el host mientras que el Jenkins (EC2) también ocupa `127.0.0.1:8080`. Cumple la cláusula [4] (solo Jenkins 8080, 80, 443 y un 3306). |
| `README.md` | Se actualizaron: módulo de **Usuarios** (ahora 5 módulos), backend accesible vía nginx (`http://localhost/api/...`), roles **`SUPERADMIN` / `OPERADOR`** (antes `ADMINISTRADOR`), demo users, CORS restringido. | La rúbrica exige ≥1 SuperAdmin con CRUD de catálogos/usuarios y ≥2 roles; la documentación quedó desalineada con el código. |
| **Rol SUPERVISOR (nueva sesión)** | Se agregó el tercer rol: `SUPERVISOR` (revisión: panel/gráficas, catálogos y registro en solo lectura; el operador registra). Seeds (`supervisor@ecochain.mx / supervisor123`), `DashboardController` y lotes abren a SUPERVISOR, UI (App/Catalogos/Login) y env/Jenkins actualizados. Tests: backend 34/34 OK, frontend 12/12 OK, build OK. | Cumple la expectativa de la rúbrica de "al menos un SuperAdmin **y otros dos roles**": SuperAdmin (control total), Supervisor (revisión/control) y Operador (registro). |

### 1.3 Rama y flujo de ramas

- Se crearon las ramas del flujo exigido: `develop` ← `main`, `test` ← `develop`, `prod` ← `test`.
- Rama activa de trabajo: **`develop`**.

### 1.4 Verificación ejecutada (lo que el pipeline debe correr)

| Suite | Resultado |
|---|---|
| Backend: `mvn test` (service) | ✅ **33 tests, 0 fallos** (AuthFlux + AuthService + LoteMapper + UsuarioService + UsuarioApiIntegration). |
| Frontend: `npm test` (vitest, client) | ✅ **12 tests, 0 fallos** (format + catálogos de interfaz). |
| Frontend: `npm run build` (vite) | ✅ **Build OK** (45 módulos, PWA incluida). |

> Esto da soporte a los pipelines `Jenkinsfile.test` y `Jenkinsfile.prod`, que ya existen y que ejecutan exactamente estas pruebas antes de desplegar.

---

## 2. Estado de cumplimiento vs. la rúbrica (resumen)

| Bloque | Estado | Evidencia |
|---|---|---|
| Generales | 🟢 **Mayormente cumplido** | Objetivo ✓, backend+frontend+BD ✓, módulos por roles ✓, UI ✓. Pendiente: montaje real en AWS/EC2. |
| Pipelines / despliegue / infra | 🟡 **Parcialmente cumplido (en repo)** | Jenkinsfile.test/prod ✓, docker-compose test/prod ✓, `.env.example` ✓, tests ✓, proxy inverso ✓ (nuevo), pero **faltan**: IaC, AWS real, EC2, webhooks, HTTPS con dominio real. |
| En materia | 🔴 **No cumplido (requiere EC2)** | Falta montaje real del EC2 con Jenkins/Docker/git. |
| Opcional (PWA) | 🟢 **Cumplido** | `manifest.webmanifest`, `sw.js`, offline banner, install prompt ya implementados. |
| NO FUNCIONALES | 🟡 | HTTPS (parcial: solo HTTP en dev/nginx container), historial (recién se inicia flujo incremental), credenciales como Jenkins credentials (parcial: defaults en `.env.example`). |
| CLÁUSULAS | 🟡 | [3] Dockerfiles ✓ / Jenkinsfile ✓ / compose ✓ / .env ✓ (parcial). [4] puertos ✓ (backend ya sin host). [5] proxy ✓ (nuevo). [7] flujo de ramas ✓ (ahora creado). |

**Veredicto de esta sesión:** el bloque de **infraestructura y despliegue** pasó de "casi vacío" a **parcialmente cubierto en el repositorio** (pipelines, entornos aislados, proxy inverso, .env, tests). Lo que **sigue pendiente** es exclusivamente lo que requiere la máquina real (EC2, AWS, dominio, Jenkins server, webhooks) — documentado en `DESPLIEGUE.md`.

---

## 3. Contexto adicional tomado del audio de la clase ("Aurdio Integradora.md")

Puntos de la clase que se integraron / sirven como base para lo implementado:

1. **Puertos y grupos de seguridad:** 22 (SSH), **8080 (Jenkins)**, 80 y 443 (único ingreso HTTP/HTTPS vía proxy inverso), 3306 (único MySQL). El backend ya no se publica en host → sin colisión con Jenkins.
2. **Bases de datos:** un solo contenedor de BD por motor; en EC2 un único MySQL compartido con bases por entorno (`ecochain_test`, `ecochain_prod`).
3. **Redes Docker:** arquitectura simple (red compartida) adoptada en `docker-compose.yml`; para EC2 se preparan redes aisladas por entorno.
4. **Dominio único (DuckDNS) + proxy inverso:** un solo dominio; los 3 proyectos se sirven por prefijos/rutas. Implementado en `deploy/nginx-ecochain.conf` (faltaba) y en el nginx del frontend (base `./`).
5. **Estructura:** monorepo con frontend + backend + infra por proyecto; backend/frontend no obligatoriamente se consumen entre sí.
6. **PWA:** puntos extra si el frontend es instalable y offline-capable → implementado (manifest, SW, banner offline, prompt de instalación).
7. **Flujo de ramas y despliegue:** `main` → `develop` → PR → `test` → PR → `prod`; pipelines test/prod por proyecto con webhooks.

---

## 4. Pendientes (fuera del alcance de este entorno)

- [ ] Montar EC2 (Jenkins, Docker, git) y ejecutar los 2 pipelines por proyecto.
- [ ] AWS (EC2, Elastic IP, Security Groups con solo 22/8080/80/443/3306).
- [ ] DuckDNS + Certbot + renovación SSL (timer).
- [ ] Crear jobs `ecochain-test` y `ecochain-prod` en Jenkins con los credentials indicados en `DESPLIEGUE.md`.
- [ ] Registrar webhooks de GitHub.
- [ ] Ejecutar PRs del flujo: develop → test → prod.
- [ ] (Opcional) IaC (Terraform/Ansible) para la EC2.

---

## 5. Conclusión

Con lo realizado en esta sesión, **EcoChain ya cumple en el repositorio** los bloques de: objetivo, módulos/roles/UI, PWA, tests (33+12), pipelines de test/prod (scaffold), compose multi-entorno, `.env.example`, proxy inverso y flujo de ramas. La mayor parte de la rúbrica ahora está **cubierta o respaldada por evidencia en el repo**; lo único que requiere la infraestructura real (EC2/AWS/HTTPS) queda documentado en `DESPLIEGUE.md`.
