package com.ecochain.config;

import com.ecochain.model.Usuario;
import com.ecochain.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Crea las cuentas base del sistema si todavía no existen.
 * No depende de ecochain.seed-demo: sin usuarios no se puede entrar al sistema.
 * Los roles válidos son SUPERADMIN, SUPERVISOR y OPERADOR.
 */
@Component
public class UsuarioInitializer implements CommandLineRunner {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    /** Contraseñas de las cuentas semilla: se sobrescriben por variables de entorno. */
    @Value("${ecochain.seed.admin-password:admin123}")
    private String passwordAdmin;

    @Value("${ecochain.seed.supervisor-password:supervisor123}")
    private String passwordSupervisor;

    @Value("${ecochain.seed.operador-password:operador123}")
    private String passwordOperador;

    public UsuarioInitializer(UsuarioRepository usuarioRepository,
                              PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        migrarRolAdministrador();
        asegurar("Super Administrador", "admin@ecochain.mx", passwordAdmin, "SUPERADMIN");
        asegurar("Supervisor de planta", "supervisor@ecochain.mx", passwordSupervisor, "SUPERVISOR");
        asegurar("Operador de planta", "operador@ecochain.mx", passwordOperador, "OPERADOR");
    }

    /**
     * Las bases creadas antes del cambio de rótulo usaban ADMINISTRADOR;
     * al arrancar se normalizan al nuevo rol SUPERADMIN.
     */
    private void migrarRolAdministrador() {
        List<Usuario> usuarios = usuarioRepository.findAll();
        boolean huboCambio = false;
        for (Usuario usuario : usuarios) {
            if ("ADMINISTRADOR".equalsIgnoreCase(usuario.getRol())) {
                usuario.setRol("SUPERADMIN");
                huboCambio = true;
            }
        }
        if (huboCambio) {
            usuarioRepository.saveAll(usuarios);
        }
    }

    private void asegurar(String nombre, String email, String password, String rol) {
        usuarioRepository.findByEmailIgnoreCase(email).ifPresentOrElse(usuario -> {
            boolean cambios = false;
            if (usuario.getPasswordHash() == null || usuario.getPasswordHash().isBlank()) {
                usuario.setPasswordHash(passwordEncoder.encode(password));
                cambios = true;
            }
            if (usuario.getRol() == null || usuario.getRol().isBlank()) {
                usuario.setRol(rol);
                cambios = true;
            }
            if (usuario.getActivo() == null) {
                usuario.setActivo(true);
                cambios = true;
            }
            if (cambios) {
                usuarioRepository.save(usuario);
            }
        }, () -> {
            Usuario usuario = new Usuario();
            usuario.setNombre(nombre);
            usuario.setEmail(email);
            usuario.setRol(rol);
            usuario.setPasswordHash(passwordEncoder.encode(password));
            usuario.setActivo(true);
            usuarioRepository.save(usuario);
        });
    }
}
