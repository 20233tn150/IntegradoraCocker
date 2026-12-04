pipeline {
    agent any

    environment {
        COMPOSE_PROJECT_NAME = 'ecochain'
        COMPOSE_FILE         = 'docker-compose.yml'
        ENV_FILE             = credentials('ecochain-env')
    }

    stages {

        stage('Detener servicios') {
            steps {
                echo 'Deteniendo contenedores existentes...'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} \
                        -f ${COMPOSE_FILE} \
                        --env-file ${ENV_FILE} \
                        down
                '''
            }
        }

        stage('Eliminar imágenes antiguas') {
            steps {
                echo 'Eliminando imágenes anteriores...'
                sh '''
                    IMAGES=$(docker compose -p ${COMPOSE_PROJECT_NAME} \
                        -f ${COMPOSE_FILE} \
                        --env-file ${ENV_FILE} \
                        config --images | sort -u)

                    for IMAGE in $IMAGES; do
                        echo "Eliminando: $IMAGE"
                        docker rmi "$IMAGE" || true
                    done
                '''
            }
        }

        stage('Crear red') {
            steps {
                echo 'Creando red ecochain-net si no existe...'
                sh 'docker network create ecochain-net || true'
            }
        }

        stage('Construir imágenes') {
            steps {
                echo 'Construyendo imágenes sin caché...'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} \
                        -f ${COMPOSE_FILE} \
                        --env-file ${ENV_FILE} \
                        build --no-cache
                '''
            }
        }

        stage('Levantar servicios') {
            steps {
                echo 'Levantando contenedores en background...'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} \
                        -f ${COMPOSE_FILE} \
                        --env-file ${ENV_FILE} \
                        up -d
                '''
            }
        }

    }

    post {
        success {
            echo 'Pipeline finalizado correctamente. EcoChain está corriendo.'
        }
        failure {
            echo 'El pipeline falló. Revisar los logs de cada stage.'
        }
    }
}
