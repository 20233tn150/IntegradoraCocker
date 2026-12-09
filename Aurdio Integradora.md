Aquí tienes la transcripción completa de la clase, organizada por temas para facilitar su lectura y comprensión:

### **1\. Puertos y Grupos de Seguridad (SSH, Jenkins y Proxy Inverso)**

> * **Puerto 22 (SSH):** Es necesario para conectarse remotamente al servidor.  
> * **Puerto 8080 (Jenkins):** Debe estar habilitado de forma pública o registrado en el grupo de seguridad. Si lo bloquean, los *webhooks* no podrán acceder a Jenkins para desplegar los *pipelines*, dejando el puerto como privado y sin acceso.  
> * **Puertos 80 y 443 (HTTP y HTTPS):** Son los únicos puertos de entrada y salida que se utilizarán para todos los proyectos, aplicaciones y APIs a través del proxy inverso:  
  * **Puerto 80 (HTTP):** Es vital mantenerlo abierto porque *Certbot* se comunica a través de él para realizar la prueba *ACME* (HTTP-01) y generar o renovar los certificados SSL del dominio. Si lo bloquean, no habrá renovación automática y el sitio HTTPS se caerá al caducar los certificados.  
  * **Puerto 443 (HTTPS):** Destinado al tráfico seguro con certificados válidos.

### **2\. Contenedores de Bases de Datos**

> * **Un solo gestor por motor:** Pueden usar MySQL, MongoDB o PostgreSQL según lo que hayan elegido, pero **no deben crear un contenedor de base de datos por cada API**.  
> * **Organización:** Si los tres proyectos del equipo usan el mismo motor (por ejemplo, todos usan MySQL o todos usan MongoDB), debe existir **un único contenedor** que aloje las tres bases de datos. Si usan motores distintos (uno en MySQL, uno en Mongo y uno en Postgres), entonces sí levantan un contenedor por cada motor, pero siempre centralizando las bases de datos que compartan tecnología.

### **3\. Arquitecturas de Red en Docker**

Para conectar los *backends* con el contenedor de la base de datos dentro de Docker, el profesor propone dos enfoques:

> 1. **Arquitectura 1: Una sola red compartida (Más sencilla)**  
   * Se meten los tres contenedores de *backend* y el contenedor de la base de datos en una única red.  
   * *Resultado:* Todos los contenedores se conocen entre sí (las APIs ven a la base de datos y también se ven entre ellas). No habrá conflictos de tablas porque cada *backend* apunta a su propio esquema o base de datos.  
> 2. **Arquitectura 2: Redes aisladas por proyecto (Más segura / Recomendada)**  
   * Se crea una red independiente para cada *backend* (3 redes en total) y se conecta el contenedor de la base de datos a las tres redes.  
   * *Resultado:* Se logran conexiones aisladas. Cada *backend* únicamente conoce al contenedor de la base de datos, pero los *backends* no tienen visibilidad entre sí.

### **4\. Dominio Único y Proxy Inverso**

> * **Un solo dominio (DuckDNS):** Solo se utiliza **un dominio** apuntando a la instancia (servidor), ya que es la base para el proxy inverso.  
> * **¿Por qué no usar tres dominios?** Crear tres dominios implicaría configurar tres proxies inversos distintos y asignar puertos adicionales para cada uno.  
> * **Configuración:** Se hace una sola configuración de proxy inverso. Dentro del bloque location de la configuración SSL, basta con duplicar las rutas (N cantidad de veces) cambiando únicamente la ubicación y dirección hacia donde apunta cada proyecto. *(Nota: Todo esto ya está documentado en Notion).*

### **5\. Estructura de los Proyectos (Monorepo y Microservicios)**

> * **Por integrante:** Si el equipo es de tres personas, cada integrante debe tener **un *frontend* y un *backend***. No se acepta dividir el proyecto en "microservicios" donde varias personas compartan un mismo *frontend* o un mismo *backend*.  
> * **Repositorios (Monorepo obligatorio):** Cada proyecto debe estar en un repositorio independiente (no se aceptan los 3 proyectos metidos en un solo repositorio). Sin embargo, cada proyecto debe seguir una estructura **Monorepo**: dentro de ese mismo repositorio deben convivir su *frontend*, su *backend* y toda su infraestructura como código (Jenkinsfile, Dockerfile, docker-compose, etc.).  
> * **Independencia entre aplicaciones:** No es obligatorio que las aplicaciones de los integrantes se consuman o interconecten entre sí; se evalúan de manera individual. Si deciden comunicarlas, queda a su criterio.

### **6\. Punto Extra: PWA (Progressive Web App)**

> * Se otorgarán **puntos extra** si al menos uno de los proyectos del equipo implementa características de **PWA** (esta dinámica busca apoyar lo visto en su materia de PWA).  
> * **Requisitos para validar la PWA:**  
  1. **Instalable:** Contar con su archivo manifest correctamente configurado.  
  2. **Modo Offline:** Manejo de caché para permitir navegar por la aplicación y consultar información previamente cargada sin conexión a internet, además de gestionar adecuadamente las peticiones que no sean GET cuando no haya red.

### **7\. Flujo de Ramas (Git), Pruebas y Despliegues (Jenkins)**

El profesor no revisará tableros Kanban, *issues*, ni exigirá una nomenclatura estricta en los *commits* (aunque recomienda usar convenciones claras y evitar mensajes como *"ahora sí final"*), pero sí evaluará estrictamente el **flujo de ramas y despliegues**:

> * **Ramas obligatorias:**  
  * main: Solo se usa para la subida inicial del proyecto y **no se vuelve a tocar** directamente. De aquí nacen las demás ramas.  
  * develop: Rama principal de desarrollo. De aquí salen ramas de trabajo/funcionalidades y aquí mismo se realizan las **pruebas unitarias** (de unidades, módulos y funcionalidades).  
  * test: Recibe *Pull Requests* (PR) únicamente desde develop. Aquí se ejecutan las **pruebas de integración** para verificar que los módulos funcionen bien en conjunto.  
  * prod: Recibe PRs desde test una vez que todo fue validado. Representa el despliegue oficial (*release*).  
> * **Configuración de Jenkins y Entornos:**  
  * Dentro de Jenkins deben existir **dos *pipelines* configurados por proyecto**: uno para test y otro para prod.  
  * Ambos despliegues deben ser accesibles y estar completamente aislados a nivel de datos:  
    * El entorno de **test** debe tener su propio *frontend*, su propio *backend*, su **base de datos de pruebas** y sus propias credenciales.  
    * El entorno de **prod** debe tener su propio *frontend*, su propio *backend*, su **base de datos de producción** y sus propias credenciales.