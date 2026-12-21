SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS vuelos_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE vuelos_db;

CREATE TABLE IF NOT EXISTS vuelos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  numero_vuelo VARCHAR(6) NOT NULL UNIQUE,
  aerolinea VARCHAR(60) NOT NULL,
  origen CHAR(3) NOT NULL,
  destino CHAR(3) NOT NULL,
  fecha_salida DATETIME NOT NULL,
  fecha_llegada DATETIME NOT NULL,
  estado ENUM('programado', 'en_vuelo', 'aterrizado', 'cancelado') NOT NULL DEFAULT 'programado',
  capacidad INT NOT NULL,
  precio_base DECIMAL(10, 2) NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_capacidad CHECK (capacidad > 0),
  CONSTRAINT chk_precio_base CHECK (precio_base >= 0),
  CONSTRAINT chk_origen_destino CHECK (origen <> destino),
  CONSTRAINT chk_fechas CHECK (fecha_llegada > fecha_salida),
  INDEX idx_vuelos_salida (fecha_salida),
  INDEX idx_vuelos_estado (estado),
  INDEX idx_vuelos_ruta (origen, destino)
);

INSERT IGNORE INTO vuelos
  (numero_vuelo, aerolinea, origen, destino, fecha_salida, fecha_llegada, estado, capacidad, precio_base)
VALUES
  ('EC1001', 'Aerolinea 1', 'UIO', 'GYE', '2026-12-22 06:30:00', '2026-12-22 07:20:00', 'programado', 150, 78.50),
  ('EC1002', 'Aerolinea 1', 'GYE', 'UIO', '2026-12-22 08:15:00', '2026-12-22 09:05:00', 'programado', 150, 78.50),
  ('EC1003', 'Aerolinea 1', 'UIO', 'CUE', '2026-12-22 09:00:00', '2026-12-22 09:55:00', 'en_vuelo', 120, 65.00),
  ('EC1004', 'Aerolinea 1', 'UIO', 'GPS', '2026-12-22 10:30:00', '2026-12-22 12:45:00', 'programado', 180, 245.00),
  ('LA2040', 'Aerolinea 2', 'GYE', 'GPS', '2026-12-22 11:00:00', '2026-12-22 12:50:00', 'en_vuelo', 174, 230.00),
  ('LA2041', 'Aerolinea 2', 'CUE', 'UIO', '2026-12-21 14:20:00', '2026-12-21 15:15:00', 'aterrizado', 144, 69.90),
  ('AV3110', 'Aerolinea 3', 'UIO', 'BOG', '2026-12-21 16:00:00', '2026-12-21 17:35:00', 'aterrizado', 180, 195.00),
  ('AV3115', 'Aerolinea 3', 'GYE', 'LIM', '2026-12-21 18:10:00', '2026-12-21 20:15:00', 'aterrizado', 180, 210.00),
  ('EC1010', 'Aerolinea 1', 'UIO', 'MEC', '2026-12-23 07:45:00', '2026-12-23 08:30:00', 'programado', 100, 58.00),
  ('EC1012', 'Aerolinea 1', 'MEC', 'UIO', '2026-12-23 13:00:00', '2026-12-23 13:45:00', 'cancelado', 100, 58.00),
  ('CM4055', 'Aerolinea 4', 'UIO', 'PTY', '2026-12-24 05:50:00', '2026-12-24 07:55:00', 'programado', 160, 289.99),
  ('LA2088', 'Aerolinea 2', 'GYE', 'CUE', '2026-12-24 15:30:00', '2026-12-24 16:10:00', 'cancelado', 120, 62.00);
