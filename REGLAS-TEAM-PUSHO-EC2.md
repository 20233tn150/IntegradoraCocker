# 🧭 Reglas del equipo — Push, EC2, DuckDNS, Certbot y flujo de ramas

> **Contexto:** Este documento se genera para cuando se requiera hacer `push` al repositorio.
> Base: `Aurdio Integradora.md` (audio de la clase) + `ANALISIS-RUBRICA-EcoChain.md` + `DESPLIEGUE.md`.

---

## 1. Lo que se debe platicar con los compañeros (EC2 / DuckDNS / Certbot)

Antes de subir o desplegar, el equipo debe alinear estas reglas:

1. **3 proyectos en la misma instancia EC2:** los tres proyectos del equipo se montan **en una sola instancia EC2** (no en tres).
2. **Misma red:** los contenedores de los 3 proyectos se conectan a **una misma red Docker** (o redes aisladas por proyecto con el MySQL compartido conectado a cada una — arquitectura recomendada en el audio).
3. **Una sola base de datos:** el profesor indicó usar **un solo gestor/base de datos** (MySQL/Mongo/Postgres). En EC2 debe haber **un único contenedor de base de datos** compartido por los 3 proyectos; cada proyecto/entorno crea su base (`ecochain_test`, `ecochain_prod`, etc.).
4. **Puertos del grupo de seguridad del EC2:** solo 22 (SSH), 8080 (Jenkins), 80 (HTTP/ACME), 443 (HTTPS) y un único 3306 (MySQL).
5. **Dominio:** un solo dominio (DuckDNS) para los 3 proyectos; proxy inverso en nginx del host con rutas por prefijo (`/`, `/ecochain/`, etc.).
6. **Certbot:** renovación vía ACME HTTP-01 por el puerto 80; certificados en `/etc/letsencrypt/`.
7. **Jenkins:** dos pipelines por proyecto (test y prod) con credenciales en Jenkins (nunca en el repo).

## 2. Reglas de commits

- El commit debe tener un mensaje **claro y descriptivo** de **qué se hizo** (ej. `Integradora Ecochain v1.2 LOCAL: proxy inverso + compose + ramas + docs`).
- **NO** usar mensajes tipo *"ahora sí final"* ni commits cosméticos sin contenido.
- Commits incrementales: cada cambio relevante va en su propio commit.
- **El usuario (Santi) siempre hace el `push`**; la IA no realiza push.

## 3. Flujo de ramas (según audio, parte 7)

| Rama | Uso | Regla |
|---|---|---|
| `main` | Subida **inicial** del proyecto; **no se vuelve a tocar** directamente. | Solo desde aquí nacen las demás. |
| `develop` | Rama principal de desarrollo. | Acá se desarrollan las funcionalidades y se hacen los PRs hacia `test`. |
| `test` | Recibe PRs **únicamente desde `develop`**. | Aquí se corren pruebas de integración. |
| `prod` | Recibe PRs **únicamente desde `test`**. | Representa el despliegue oficial (release). |

Flujo: `main` → `develop` → PR → `test` → PR → `prod`.

## 4. Cuándo hacer push

- Push a `develop` → dispara pipeline de **test**.
- Push a `test` → despliegue a entorno de **test** (manual/PR).
- Push a `prod` → despliegue a **producción** (PR desde `test`).

## 5. Checklist antes de un push

- [ ] Commits con mensajes descriptivos.
- [ ] Sin secrets/credenciales en el repo (todo en Jenkins credentials / `.env`).
- [ ] Tests locales en verde (`mvn test`, `npm test`, `npm run build`).
- [ ] Rama correcta según el flujo (develop → test → prod).
- [ ] No subir archivos `.md` de análisis/contexto/informe al repo.
