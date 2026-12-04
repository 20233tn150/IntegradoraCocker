// Genera los iconos PNG de la PWA sin dependencias externas.
// Uso: node scripts/generate-icons.mjs
// Produce: public/icons/icon-192.png, icon-512.png,
//          icon-512-maskable.png y apple-touch-icon.png
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'public', 'icons')

// ---------------------------------------------------------- PNG (RGBA)
const TABLA_CRC = (() => {
  const tabla = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    tabla[n] = c
  }
  return tabla
})()

function crc32(buffer) {
  let c = -1
  for (let i = 0; i < buffer.length; i++) c = TABLA_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(tipo, datos) {
  const longitud = Buffer.alloc(4)
  longitud.writeUInt32BE(datos.length)
  const tipoBuf = Buffer.from(tipo, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([tipoBuf, datos])))
  return Buffer.concat([longitud, tipoBuf, datos, crc])
}

function png(size, pixel) {
  const bruto = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    const inicio = y * (size * 4 + 1)
    bruto[inicio] = 0 // filtro: ninguno
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y)
      const o = inicio + 1 + x * 4
      bruto[o] = r
      bruto[o + 1] = g
      bruto[o + 2] = b
      bruto[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // profundidad de bits
  ihdr[9] = 6 // color RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(bruto, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// ---------------------------------------------------------- Icono
const BG = [15, 53, 39] // #0f3527 (verde del tema)
const HOJA = [201, 242, 90] // #c9f25a (verde ácido de la marca)

/**
 * Hoja en forma de vesica (intersección de dos círculos) rotada 45°.
 * escala > 1 deja la hoja más pequeña (para la zona segura del icono maskable).
 */
function hoja(x, y, size, escala) {
  const u = ((x + 0.5) / size) * 2 - 1
  const v = ((y + 0.5) / size) * 2 - 1

  // rotación 45° para que la hoja apunte en diagonal
  const c = Math.SQRT1_2
  const ru = (u + v) * c
  const rv = (-u + v) * c

  const pu = ru * escala
  const pv = rv * escala

  const d = 0.5
  const R = 0.78
  const dentro =
    (pu - d) ** 2 + pv ** 2 <= R * R &&
    (pu + d) ** 2 + pv ** 2 <= R * R

  if (dentro) {
    // nervadura central en el color de fondo
    if (Math.abs(pu) < 0.02) return [BG[0], BG[1], BG[2], 255]
    return [HOJA[0], HOJA[1], HOJA[2], 255]
  }
  return [BG[0], BG[1], BG[2], 255]
}

mkdirSync(OUT, { recursive: true })
const archivos = [
  ['icon-192.png', 192, 1.0],
  ['icon-512.png', 512, 1.0],
  ['icon-512-maskable.png', 512, 1.2],
  ['apple-touch-icon.png', 180, 1.0]
]
for (const [nombre, size, escala] of archivos) {
  writeFileSync(join(OUT, nombre), png(size, (x, y) => hoja(x, y, size, escala)))
  console.log(`✓ ${nombre} (${size}x${size})`)
}
