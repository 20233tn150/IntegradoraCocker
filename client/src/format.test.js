import { describe, expect, it } from 'vitest'
import {
  ESTADO_LABEL,
  MOTIVO_LABEL,
  MOTIVOS,
  TIPOS_AREA,
  fmtCompact,
  fmtDate,
  fmtKg,
  fmtMoney,
  fmtNumber,
  fmtPct,
  todayISO
} from './format.js'

describe('fmtMoney', () => {
  it('formatea como moneda mexicana con dos decimales', () => {
    expect(fmtMoney(231.25)).toBe('$231.25')
    expect(fmtMoney(1000)).toBe('$1,000.00')
  })

  it('usa cero cuando el valor es nulo o indefinido', () => {
    expect(fmtMoney(null)).toBe('$0.00')
    expect(fmtMoney(undefined)).toBe('$0.00')
  })
})

describe('fmtKg y fmtNumber', () => {
  it('agrega la unidad kg', () => {
    expect(fmtKg(12.5)).toBe('12.5 kg')
    expect(fmtKg(0)).toBe('0 kg')
  })

  it('formatea números con máximo dos decimales', () => {
    expect(fmtNumber(1234.567)).toBe('1,234.57')
  })
})

describe('fmtPct', () => {
  it('muestra un decimal y el símbolo de porcentaje', () => {
    expect(fmtPct(12.34)).toBe('12.3%')
    expect(fmtPct(0)).toBe('0.0%')
  })
})

describe('fmtDate', () => {
  it('convierte ISO a dd/mm/aaaa', () => {
    expect(fmtDate('2026-11-25')).toBe('25/11/2026')
  })

  it('muestra un guion cuando no hay fecha', () => {
    expect(fmtDate(null)).toBe('—')
    expect(fmtDate('')).toBe('—')
  })
})

describe('fmtCompact', () => {
  it('abrevia miles con k', () => {
    expect(fmtCompact(1500)).toBe('1.5k')
    expect(fmtCompact(2000)).toBe('2k')
    expect(fmtCompact(999)).toBe('999')
  })
})

describe('catálogos de la interfaz', () => {
  it('cada motivo tiene etiqueta amigable', () => {
    expect(MOTIVOS).toHaveLength(6)
    expect(MOTIVO_LABEL.FALLA_CALIBRACION).toBe('Falla de calibración')
    expect(MOTIVO_LABEL.OTRO).toBe('Otro')
  })

  it('los estados del lote cubren almacén y enviado', () => {
    expect(ESTADO_LABEL.EN_ALMACEN).toBe('En almacén')
    expect(ESTADO_LABEL.ENVIADO).toBe('Enviado')
  })

  it('los tipos de área son Área y Máquina', () => {
    expect(TIPOS_AREA.map((t) => t.value)).toEqual(['AREA', 'MAQUINA'])
  })
})

describe('todayISO', () => {
  it('devuelve la fecha de hoy en formato AAAA-MM-DD', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
