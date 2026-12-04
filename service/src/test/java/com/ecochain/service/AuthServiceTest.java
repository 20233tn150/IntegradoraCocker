package com.ecochain.service;

import com.ecochain.dto.LoginRequest;
import com.ecochain.dto.LoginResponse;
import com.ecochain.exception.ApiException;
import com.ecochain.model.Sesion;
import com.ecochain.model.Usuario;
import com.ecochain.repository.SesionRepository;
import com.ecochain.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private SesionRepository sesionRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AuthService authService;

    private Usuario usuarioActivo() {
        Usuario usuario = new Usuario();
        usuario.setId(1L);
        usuario.setNombre("Super Administrador");
        usuario.setEmail("admin@ecochain.mx");
        usuario.setRol("SUPERADMIN");
        usuario.setPasswordHash("$2a$10$hash");
        usuario.setActivo(true);
        return usuario;
    }

    @Test
    void loginCorrectoCreaSesionConToken() {
        Usuario usuario = usuarioActivo();
        when(usuarioRepository.findByEmailIgnoreCase("admin@ecochain.mx"))
                .thenReturn(Optional.of(usuario));
        when(passwordEncoder.matches("admin123", "$2a$10$hash")).thenReturn(true);

        LoginResponse respuesta = authService.login(
                new LoginRequest("admin@ecochain.mx", "admin123"));

        assertNotNull(respuesta.token());
        assertFalse(respuesta.token().isBlank());
        assertEquals("SUPERADMIN", respuesta.usuario().rol());

        ArgumentCaptor<Sesion> captor = ArgumentCaptor.forClass(Sesion.class);
        verify(sesionRepository).save(captor.capture());
        Sesion sesion = captor.getValue();
        assertEquals(respuesta.token(), sesion.getToken());
        assertEquals(1L, sesion.getIdUsuario());
        assertTrue(sesion.getExpiraEn().isAfter(LocalDateTime.now()));
    }

    @Test
    void loginConPasswordIncorrectaEsRechazado() {
        when(usuarioRepository.findByEmailIgnoreCase("admin@ecochain.mx"))
                .thenReturn(Optional.of(usuarioActivo()));
        when(passwordEncoder.matches("mala", "$2a$10$hash")).thenReturn(false);

        ApiException error = assertThrows(ApiException.class,
                () -> authService.login(new LoginRequest("admin@ecochain.mx", "mala")));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatus());
        verify(sesionRepository, never()).save(any());
    }

    @Test
    void loginSinUsuarioEsRechazado() {
        when(usuarioRepository.findByEmailIgnoreCase("nobody@ecochain.mx"))
                .thenReturn(Optional.empty());

        ApiException error = assertThrows(ApiException.class,
                () -> authService.login(new LoginRequest("nobody@ecochain.mx", "x")));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatus());
    }

    @Test
    void usuarioPorTokenDevuelveVacioSiExpiro() {
        Sesion sesion = new Sesion();
        sesion.setToken("token-viejo");
        sesion.setIdUsuario(1L);
        sesion.setExpiraEn(LocalDateTime.now().minusHours(1));
        when(sesionRepository.findByToken("token-viejo")).thenReturn(Optional.of(sesion));

        assertTrue(authService.usuarioPorToken("token-viejo").isEmpty());
    }

    @Test
    void usuarioPorTokenDevuelveElUsuarioSiEsValido() {
        Sesion sesion = new Sesion();
        sesion.setToken("token-bueno");
        sesion.setIdUsuario(1L);
        sesion.setExpiraEn(LocalDateTime.now().plusHours(2));
        when(sesionRepository.findByToken("token-bueno")).thenReturn(Optional.of(sesion));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuarioActivo()));

        assertTrue(authService.usuarioPorToken("token-bueno").isPresent());
    }

    @Test
    void tieneRolComparaSinImportarMayusculas() {
        assertTrue(AuthService.tieneRol(usuarioActivo(), "SUPERADMIN"));
        assertTrue(AuthService.tieneRol(usuarioActivo(), "superadmin"));
        assertFalse(AuthService.tieneRol(usuarioActivo(), "OPERADOR"));
        assertFalse(AuthService.tieneRol(null, "SUPERADMIN"));
    }
}
