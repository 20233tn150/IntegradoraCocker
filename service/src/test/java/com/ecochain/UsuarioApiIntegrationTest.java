package com.ecochain;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Pruebas de integración del CRUD de usuarios (solo SuperAdmin).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UsuarioApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginSuperadmin() throws Exception {
        return login("admin@ecochain.mx", "admin123");
    }

    private String login(String email, String password) throws Exception {
        MvcResult resultado = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode cuerpo = objectMapper.readTree(resultado.getResponse().getContentAsString());
        return cuerpo.get("token").asText();
    }

    private String directorio(String token) throws Exception {
        return mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void flujoCompletoCrearActualizarEliminar() throws Exception {
        String token = loginSuperadmin();
        String email = "prueba-" + System.nanoTime() + "@ecochain.mx";

        // Alta
        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Prueba Integracion\",\"email\":\"" + email + "\","
                                + "\"password\":\"clave12345\",\"rol\":\"OPERADOR\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rol").value("OPERADOR"))
                .andExpect(jsonPath("$.activo").value(true));

        assertTrue(directorio(token).contains(email), "el usuario nuevo debe aparecer en el listado");

        // Edición: cambio de rol y desactivación
        JsonNode lista = objectMapper.readTree(directorio(token));
        long idNuevo = -1;
        for (JsonNode usuario : lista) {
            if (email.equals(usuario.get("email").asText())) {
                idNuevo = usuario.get("id").asLong();
            }
        }
        assertTrue(idNuevo > 0, "debe existir el id del usuario creado");

        mockMvc.perform(put("/api/usuarios/" + idNuevo)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":\"SUPERADMIN\",\"activo\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("SUPERADMIN"))
                .andExpect(jsonPath("$.activo").value(false));

        // Baja
        mockMvc.perform(delete("/api/usuarios/" + idNuevo)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        assertFalse(directorio(token).contains(email), "el usuario eliminado ya no debe aparecer");
    }

    @Test
    void noSePuedeCrearUsuarioConCorreoRepetido() throws Exception {
        String token = loginSuperadmin();

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Duplicado\",\"email\":\"admin@ecochain.mx\","
                                + "\"password\":\"clave12345\",\"rol\":\"OPERADOR\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void passwordCortaResponde400() throws Exception {
        String token = loginSuperadmin();

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Corto\",\"email\":\"corto@ecochain.mx\","
                                + "\"password\":\"123\",\"rol\":\"OPERADOR\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void noSePuedeEliminarElSuperadminSemilla() throws Exception {
        String token = loginSuperadmin();
        JsonNode lista = objectMapper.readTree(directorio(token));
        long idAdmin = -1;
        for (JsonNode usuario : lista) {
            if ("admin@ecochain.mx".equals(usuario.get("email").asText())) {
                idAdmin = usuario.get("id").asLong();
            }
        }
        assertTrue(idAdmin > 0, "el superadmin semilla debe existir");

        // Intentar desactivarlo: como es el único SuperAdmin activo, debe fallar.
        mockMvc.perform(put("/api/usuarios/" + idAdmin)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"activo\":false}"))
                .andExpect(status().isBadRequest());
    }
}
