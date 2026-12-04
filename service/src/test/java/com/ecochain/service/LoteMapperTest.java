package com.ecochain.service;

import com.ecochain.model.LoteMerma;
import com.ecochain.model.Material;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Pruebas de la lógica financiera: costo de la merma = kilos × costo por kg. */
class LoteMapperTest {

    private LoteMerma lote(String kilos) {
        LoteMerma lote = new LoteMerma();
        lote.setKilos(new BigDecimal(kilos));
        return lote;
    }

    private Material material(String costoPorKg) {
        Material material = new Material();
        material.setCostoPorKg(new BigDecimal(costoPorKg));
        return material;
    }

    @Test
    void costoEsKilosPorCostoPorKg() {
        BigDecimal costo = LoteMapper.costoEstimado(lote("12.5"), material("18.50"));
        assertEquals(new BigDecimal("231.25"), costo);
    }

    @Test
    void redondeaADosDecimales() {
        BigDecimal costo = LoteMapper.costoEstimado(lote("3"), material("0.333"));
        assertEquals(new BigDecimal("1.00"), costo);
    }

    @Test
    void sinMaterialElCostoEsCero() {
        BigDecimal costo = LoteMapper.costoEstimado(lote("10"), null);
        assertEquals(new BigDecimal("0.00"), costo);
    }

    @Test
    void sinKilosElCostoEsCero() {
        LoteMerma lote = new LoteMerma();
        BigDecimal costo = LoteMapper.costoEstimado(lote, material("18.50"));
        assertEquals(new BigDecimal("0.00"), costo);
    }
}
