# API de Registro de Vuelos

Aplicación web con arquitectura de **tres capas** (**FrontEnd**, **BackEnd** y **Base de Datos MySQL**) para administrar el catálogo de vuelos de una aerolínea regional.

## Estructura del Proyecto

```text
Vargas_Cesar/
├── backend/
│   ├── src/
│   │   ├── db.js           
│   │   ├── validators.js  
│   │   ├── routes.js      
│   │   └── server.js      
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── index.html        
│   ├── styles.css          
│   ├── app.js             
│   └── Dockerfile
├── docs/
│   ├── documento_diseno.md 
│   └── screenshots/       
├── schema.sql              
├── docker-compose.yml     
├── api.http                
├── .env.example          
└── README.md
```

---

## Requisitos Previos

- **Con Docker (recomendado):** Docker Desktop y Docker Compose.
- **Ejecución local (opcional):** Node.js 20+, npm y MySQL 8.0.

---

## Variables de Entorno

Copia `.env.example` como `.env` (o `backend/.env` para ejecución local). Ninguna credencial se escribe en el código fuente.

| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `PORT` | Puerto donde escucha el BackEnd Express | `3000` |
| `DB_HOST` | Host del servidor MySQL (`db` en Docker, `localhost` en local) | `localhost` |
| `DB_PORT` | Puerto de MySQL | `3306` |
| `DB_USER` | Usuario de MySQL | `root` |
| `DB_PASSWORD` | Contraseña de MySQL | `root_password` |
| `DB_NAME` | Nombre de la base de datos | `vuelos_db` |

---

## Instalación y Ejecución

### Opción 1: Con Docker (recomendada)

1. Clona el repositorio y entra en la carpeta del proyecto.
2. (Opcional) Crea tu archivo `.env` a partir de `.env.example`.
3. Levanta los tres contenedores (MySQL inicializa automáticamente `schema.sql`):

```bash
docker compose up --build -d
```

4. Accede a los servicios:
   - **FrontEnd:** http://localhost:8080
   - **BackEnd (API REST):** http://localhost:3000/api/vuelos
   - **Salud del sistema:** http://localhost:3000/api/health

5. Para detener los contenedores:

```bash
docker compose down
```

*(Usa `docker compose down -v` si deseas reiniciar la base de datos desde cero).*

### Opción 2: Ejecución Local (sin Docker)

1. Ejecuta el script SQL en tu servidor MySQL local:

```bash
mysql -u root -p < schema.sql
```

2. Configura las variables de entorno del BackEnd:

```bash
cd backend
cp .env.example .env
```

3. Instala dependencias e inicia la API en el puerto 3000:

```bash
npm install
npm start
```

4. Abre `frontend/index.html` con Live Server (o cualquier servidor estático).

---

## Documentación de Endpoints

Base URL: `http://localhost:3000/api`

### 1. Estado del servicio
- **GET** `/api/health`

```bash
curl http://localhost:3000/api/health
```

Respuesta `200 OK`:
```json
{ "status": "ok", "database": "connected" }
```

### 2. Estadísticas de operación
- **GET** `/api/estadisticas`

```bash
curl http://localhost:3000/api/estadisticas
```

Respuesta `200 OK`:
```json
{
  "total_vuelos": 12,
  "por_estado": {
    "programado": 5,
    "en_vuelo": 2,
    "aterrizado": 3,
    "cancelado": 2
  },
  "capacidad_total": 1758,
  "precio_promedio": 136.66,
  "aerolineas_activas": 4,
  "por_aerolinea": [
    { "aerolinea": "Aerolínea Regional Andina", "total": 6 }
  ]
}
```

### 3. Listar y filtrar vuelos
- **GET** `/api/vuelos`
- Parámetros query opcionales: `origen`, `destino`, `estado`, `fecha_desde`, `fecha_hasta`, `page`, `limit`.

```bash
curl "http://localhost:3000/api/vuelos?origen=UIO&estado=programado&page=1&limit=10"
```

Respuesta `200 OK`:
```json
{
  "data": [
    {
      "id": 1,
      "numero_vuelo": "EC1001",
      "aerolinea": "Aerolínea Regional Andina",
      "origen": "UIO",
      "destino": "GYE",
      "fecha_salida": "2026-12-22 06:30:00",
      "fecha_llegada": "2026-12-22 07:20:00",
      "estado": "programado",
      "capacidad": 150,
      "precio_base": 78.5,
      "creado_en": "2026-12-21 12:30:00"
    }
  ],
  "pagination": {
    "total": 4,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

### 4. Obtener un vuelo por ID
- **GET** `/api/vuelos/:id`

```bash
curl http://localhost:3000/api/vuelos/1
```

### 5. Registrar un vuelo
- **POST** `/api/vuelos`

```bash
curl -X POST http://localhost:3000/api/vuelos \
  -H "Content-Type: application/json" \
  -d '{
    "numero_vuelo": "EC1099",
    "aerolinea": "Aerolínea Regional Andina",
    "origen": "UIO",
    "destino": "SCY",
    "fecha_salida": "2026-12-25 08:00:00",
    "fecha_llegada": "2026-12-25 10:15:00",
    "estado": "programado",
    "capacidad": 160,
    "precio_base": 255.00
  }'
```

Códigos de respuesta: `201 Created`, `400 Bad Request` (datos inválidos), `409 Conflict` (`numero_vuelo` duplicado).

### 6. Actualizar un vuelo
- **PUT** `/api/vuelos/:id`

```bash
curl -X PUT http://localhost:3000/api/vuelos/1 \
  -H "Content-Type: application/json" \
  -d '{
    "numero_vuelo": "EC1001",
    "aerolinea": "Aerolínea Regional Andina",
    "origen": "UIO",
    "destino": "GYE",
    "fecha_salida": "2026-12-22 06:30:00",
    "fecha_llegada": "2026-12-22 07:20:00",
    "estado": "en_vuelo",
    "capacidad": 150,
    "precio_base": 82.00
  }'
```

Códigos de respuesta: `200 OK`, `400 Bad Request`, `404 Not Found`, `409 Conflict`.

### 7. Eliminar un vuelo
- **DELETE** `/api/vuelos/:id`

```bash
curl -X DELETE http://localhost:3000/api/vuelos/13
```

Códigos de respuesta: `200 OK`, `404 Not Found`.

---

## Pruebas con `api.http`

Abre el archivo [api.http](api.http) en Visual Studio Code con la extensión **REST Client** instalada y haz clic en **Send Request** sobre cualquier bloque para ejecutar cada endpoint.

## Documento de Diseño

Consulta las decisiones de arquitectura, validaciones y capturas de pantalla en [docs/documento_diseno.md](docs/documento_diseno.md).
