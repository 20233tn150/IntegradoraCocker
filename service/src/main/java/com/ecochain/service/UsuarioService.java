package com.ecochain.service;

import com.ecochain.dto.UsuarioAdminResponse;
import com.ecochain.dto.UsuarioCreateRequest;
import com.ecochain.dto.UsuarioUpdateRequest;
import com.ecochain.exception.ApiException;
import com.ecochain.model.Sesion;
import com.ecochain.model.Usuario;
import com.ecochain.repository.SesionRepository;
import com.ecochain.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Gestión de usuarios del sistema (solo SuperAdmin).
 * Reglas de negocio: correo único, roles válidos (SUPERADMIN, SUPERVISOR y OPERADOR),
 * nunca quedarse sin un SuperAdmin activo y no poder bloquearse a uno mismo.
 */
@Service
public class UsuarioService {

    public static final String ROL_SUPERADMIN = "SUPERADMIN";
    public static final String ROL_SUPERVISOR = "SUPERVISOR";
    public static final String ROL_OPERADOR = "OPERADOR";
    private static final Set<String> ROLES_VALIDOS = Set.of(ROL_SUPERADMIN, ROL_SUPERVISOR, ROL_OPERADOR);

    private final UsuarioRepository usuarioRepository;
    private final SesionRepository sesionRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioService(UsuarioRepository usuarioRepository,
                          SesionRepository sesionRepository,
                          PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.sesionRepository = sesionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UsuarioAdminResponse> listar() {
        return usuarioRepository.findAll().stream()
                .sorted(Comparator.comparing(Usuario::getId))
                .map(UsuarioAdminResponse::de)
                .toList();
    }

    @Transactional
    public UsuarioAdminResponse crear(UsuarioCreateRequest request) {
        String email = request.email().trim();
        if (usuarioRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un usuario con ese correo");
        }

        Usuario usuario = new Usuario();
        usuario.setNombre(request.nombre().trim());
        usuario.setEmail(email);
        usuario.setRol(normalizarRol(request.rol()));
        usuario.setPasswordHash(passwordEncoder.encode(request.password()));
        usuario.setActivo(request.activo() == null || request.activo());
        return UsuarioAdminResponse.de(usuarioRepository.save(usuario));
    }

    @Transactional
    public UsuarioAdminResponse actualizar(Long id, UsuarioUpdateRequest request, Usuario actual) {
        Usuario usuario = buscar(id);

        boolean eraSuperadminActivo = esSuperadminActivo(usuario);

        if (request.nombre() != null && !request.nombre().isBlank()) {
            usuario.setNombre(request.nombre().trim());
        }

        if (request.email() != null && !request.email().isBlank()) {
            String email = request.email().trim();
            usuarioRepository.findByEmailIgnoreCase(email)
                    .filter(otro -> !otro.getId().equals(id))
                    .ifPresent(otro -> {
                        throw new ApiException(HttpStatus.CONFLICT, "Ya existe un usuario con ese correo");
                    });
            usuario.setEmail(email);
        }

        if (request.rol() != null && !request.rol().isBlank()) {
            String nuevoRol = normalizarRol(request.rol());
            if (id.equals(actual.getId()) && !nuevoRol.equalsIgnoreCase(usuario.getRol())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "No puedes cambiar tu propio rol");
            }
            usuario.setRol(nuevoRol);
        }

        if (request.activo() != null) {
            if (id.equals(actual.getId()) && !request.activo()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "No puedes desactivar tu propia cuenta");
            }
            usuario.setActivo(request.activo());
        }

        boolean cambioPassword = request.password() != null && !request.password().isBlank();
        if (cambioPassword) {
            usuario.setPasswordHash(passwordEncoder.encode(request.password().trim()));
        }

        // Garantiza que siempre quede al menos un SuperAdmin activo en el sistema.
        if (eraSuperadminActivo && !esSuperadminActivo(usuario)) {
            exigirOtroSuperadmin(id);
        }

        Usuario guardado = usuarioRepository.save(usuario);

        if (cambioPassword) {
            // Fuerza el reingreso con la contraseña nueva.
            sesionRepository.deleteByIdUsuario(guardado.getId());
        }
        return UsuarioAdminResponse.de(guardado);
    }

    @Transactional
    public void eliminar(Long id, Usuario actual) {
        if (id.equals(actual.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No puedes eliminar tu propia cuenta");
        }

        Usuario usuario = buscar(id);
        if (esSuperadminActivo(usuario)) {
            exigirOtroSuperadmin(id);
        }

        sesionRepository.deleteByIdUsuario(id);
        usuarioRepository.delete(usuario);
    }

    private Usuario buscar(Long id) {
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Usuario no encontrado"));
    }

    private void exigirOtroSuperadmin(Long id) {
        if (usuarioRepository.contarOtrosSuperadminsActivos(id) == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Debe existir al menos un SuperAdmin activo en el sistema");
        }
    }

    private static boolean esSuperadminActivo(Usuario usuario) {
        return ROL_SUPERADMIN.equalsIgnoreCase(usuario.getRol()) && usuario.isActivo();
    }

    private static String normalizarRol(String rol) {
        String normalizado = rol.trim().toUpperCase(Locale.ROOT);
        if (!ROLES_VALIDOS.contains(normalizado)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Rol no válido: usa SUPERADMIN, SUPERVISOR o OPERADOR");
        }
        return normalizado;
    }
}
