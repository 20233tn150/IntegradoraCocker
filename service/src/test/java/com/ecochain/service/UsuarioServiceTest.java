package com.ecochain.service;

import com.ecochain.dto.UsuarioAdminResponse;
import com.ecochain.dto.UsuarioCreateRequest;
import com.ecochain.dto.UsuarioUpdateRequest;
import com.ecochain.exception.ApiException;
import com.ecochain.model.Usuario;
import com.ecochain.repository.SesionRepository;
import com.ecochain.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private SesionRepository sesionRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UsuarioService usuarioService;

    private Usuario usuario(Long id, String rol, boolean activo) {
        Usuario usuario = new Usuario();
        usuario.setId(id);
        usuario.setNombre("Usuario " + id);
        usuario.setEmail("usuario" + id + "@ecochain.mx");
        usuario.setRol(rol);
        usuario.setPasswordHash("$2a$10$hash");
        usuario.setActivo(activo);
        return usuario;
    }

    private UsuarioCreateRequest solicitud(String nombre, String email, String password, String rol) {
        return new UsuarioCreateRequest(nombre, email, password, rol, true);
    }

    // ---------------------------------------------------------- crear

    @Test
    void crearUsuarioNormalizaElRolYEncriptaLaPassword() {
        when(usuarioRepository.findByEmailIgnoreCase("nuevo@ecochain.mx"))
                .thenReturn(Optional.empty());
        when(passwordEncoder.encode("clave12345")).thenReturn("$2a$10$nuevo");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> {
            Usuario guardado = invocation.getArgument(0);
            guardado.setId(9L);
            return guardado;
        });

        UsuarioAdminResponse respuesta = usuarioService.crear(
                solicitud("Nuevo Usuario", "nuevo@ecochain.mx", "clave12345", "operador"));

        assertEquals(9L, respuesta.id());
        assertEquals("OPERADOR", respuesta.rol());
        assertTrue(respuesta.activo());
        verify(passwordEncoder).encode("clave12345");
    }

    @Test
    void crearUsuarioConRolSupervisorSeGuarda() {
        when(usuarioRepository.findByEmailIgnoreCase("sup@ecochain.mx"))
                .thenReturn(Optional.empty());
        when(passwordEncoder.encode("clave12345")).thenReturn("$2a$10$nuevo");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> {
            Usuario guardado = invocation.getArgument(0);
            guardado.setId(10L);
            return guardado;
        });

        UsuarioAdminResponse respuesta = usuarioService.crear(
                solicitud("Supervisor", "sup@ecochain.mx", "clave12345", "supervisor"));

        assertEquals(10L, respuesta.id());
        assertEquals("SUPERVISOR", respuesta.rol());
        assertTrue(respuesta.activo());
        verify(passwordEncoder).encode("clave12345");
    }

    @Test
    void crearUsuarioConCorreoRepetidoEsConflicto() {
        when(usuarioRepository.findByEmailIgnoreCase("admin@ecochain.mx"))
                .thenReturn(Optional.of(usuario(1L, "SUPERADMIN", true)));

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.crear(
                solicitud("Otro", "admin@ecochain.mx", "clave12345", "OPERADOR")));

        assertEquals(HttpStatus.CONFLICT, error.getStatus());
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void crearUsuarioConRolInvalidoEsRechazado() {
        when(usuarioRepository.findByEmailIgnoreCase("otro@ecochain.mx"))
                .thenReturn(Optional.empty());

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.crear(
                solicitud("Otro", "otro@ecochain.mx", "clave12345", "INVITADO")));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).save(any());
    }

    // ---------------------------------------------------------- eliminar

    @Test
    void noPuedoEliminarMiPropiaCuenta() {
        Usuario yo = usuario(1L, "SUPERADMIN", true);

        ApiException error = assertThrows(ApiException.class,
                () -> usuarioService.eliminar(1L, yo));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).delete(any());
    }

    @Test
    void noSePuedeEliminarElUltimoSuperadminActivo() {
        Usuario superadmin = usuario(2L, "SUPERADMIN", true);
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(superadmin));
        when(usuarioRepository.contarOtrosSuperadminsActivos(2L)).thenReturn(0L);

        ApiException error = assertThrows(ApiException.class,
                () -> usuarioService.eliminar(2L, usuario(1L, "SUPERADMIN", true)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).delete(any());
    }

    @Test
    void eliminarOperadorBorraSusSesionesYLaCuenta() {
        Usuario operador = usuario(5L, "OPERADOR", true);
        when(usuarioRepository.findById(5L)).thenReturn(Optional.of(operador));

        usuarioService.eliminar(5L, usuario(1L, "SUPERADMIN", true));

        verify(sesionRepository).deleteByIdUsuario(5L);
        verify(usuarioRepository).delete(operador);
    }

    // ---------------------------------------------------------- actualizar

    @Test
    void noPuedoCambiarMiPropioRol() {
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario(1L, "SUPERADMIN", true)));

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.actualizar(
                1L, new UsuarioUpdateRequest(null, null, "OPERADOR", null, null),
                usuario(1L, "SUPERADMIN", true)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void noPuedoDesactivarmeAMiMismo() {
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario(1L, "SUPERADMIN", true)));

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.actualizar(
                1L, new UsuarioUpdateRequest(null, null, null, false, null),
                usuario(1L, "SUPERADMIN", true)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void noSePuedeDesactivarElUltimoSuperadmin() {
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(usuario(2L, "SUPERADMIN", true)));
        when(usuarioRepository.contarOtrosSuperadminsActivos(2L)).thenReturn(0L);

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.actualizar(
                2L, new UsuarioUpdateRequest(null, null, null, false, null),
                usuario(1L, "SUPERADMIN", true)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void cambiarPasswordCierraLasSesionesDelUsuario() {
        Usuario operador = usuario(5L, "OPERADOR", true);
        when(usuarioRepository.findById(5L)).thenReturn(Optional.of(operador));
        when(passwordEncoder.encode("claveNueva1")).thenReturn("$2a$10$cambiada");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        usuarioService.actualizar(
                5L, new UsuarioUpdateRequest(null, null, null, null, "claveNueva1"),
                usuario(1L, "SUPERADMIN", true));

        assertEquals("$2a$10$cambiada", operador.getPasswordHash());
        verify(sesionRepository).deleteByIdUsuario(5L);
    }

    @Test
    void usuarioInexistenteResponde404() {
        when(usuarioRepository.findById(77L)).thenReturn(Optional.empty());

        ApiException error = assertThrows(ApiException.class, () -> usuarioService.actualizar(
                77L, new UsuarioUpdateRequest("Nombre", null, null, null, null),
                usuario(1L, "SUPERADMIN", true)));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatus());
    }
}
