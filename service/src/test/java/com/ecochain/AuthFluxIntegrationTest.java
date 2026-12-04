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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Pruebas de integración del flujo de autenticación y roles:
 * login, token obligatorio, y control de acceso por rol (401/403).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthFluxIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String login(String email, String password) throws Exception {
        MvcResult resultado = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode cuerpo = objectMapper.readTree(resultado.getResponse().getContentAsString());
        return cuerpo.get("token").asText();
    }

    @Test
    void superadminPuedeIniciarSesion() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@ecochain.mx\",\"password\":\"admin123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.usuario.rol").value("SUPERADMIN"));
    }

    @Test
    void passwordIncorrectaResponde401() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@ecochain.mx\",\"password\":\"equivocada\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sinTokenNoSeAccedeALaApi() throws Exception {
        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenFalsoResponde401() throws Exception {
        mockMvc.perform(get("/api/dashboard")
                        .header("Authorization", "Bearer token-inexistente"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void superadminPuedeVerElDashboard() throws Exception {
        String token = login("admin@ecochain.mx", "admin123");

        mockMvc.perform(get("/api/dashboard")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.anio").exists())
                .andExpect(jsonPath("$.kilosTotales").exists());
    }

    @Test
    void operadorNoPuedeVerElDashboard() throws Exception {
        String token = login("operador@ecochain.mx", "operador123");

        mockMvc.perform(get("/api/dashboard")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void operadorNoPuedeVerNiCrearUsuarios() throws Exception {
        String token = login("operador@ecochain.mx", "operador123");

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"X\",\"email\":\"x@ecochain.mx\","
                                + "\"password\":\"clave12345\",\"rol\":\"OPERADOR\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void superadminPuedeVerElDirectorioDeUsuarios() throws Exception {
        String token = login("admin@ecochain.mx", "admin123");

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.email == 'admin@ecochain.mx')]").exists());
    }
}
