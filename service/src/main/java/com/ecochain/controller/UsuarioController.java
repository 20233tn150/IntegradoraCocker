package com.ecochain.controller;

import com.ecochain.dto.UsuarioAdminResponse;
import com.ecochain.dto.UsuarioCreateRequest;
import com.ecochain.dto.UsuarioUpdateRequest;
import com.ecochain.model.Usuario;
import com.ecochain.security.AuthInterceptor;
import com.ecochain.security.RequiereRol;
import com.ecochain.service.UsuarioService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** CRUD de usuarios: exclusivo del SuperAdmin. */
@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @GetMapping
    @RequiereRol(UsuarioService.ROL_SUPERADMIN)
    public List<UsuarioAdminResponse> listar() {
        return usuarioService.listar();
    }

    @PostMapping
    @RequiereRol(UsuarioService.ROL_SUPERADMIN)
    public ResponseEntity<UsuarioAdminResponse> crear(
            @Valid @RequestBody UsuarioCreateRequest request) {
        return ResponseEntity.status(201).body(usuarioService.crear(request));
    }

    @PutMapping("/{id}")
    @RequiereRol(UsuarioService.ROL_SUPERADMIN)
    public UsuarioAdminResponse actualizar(@PathVariable Long id,
                                           @Valid @RequestBody UsuarioUpdateRequest request,
                                           HttpServletRequest httpRequest) {
        return usuarioService.actualizar(id, request, usuario(httpRequest));
    }

    @DeleteMapping("/{id}")
    @RequiereRol(UsuarioService.ROL_SUPERADMIN)
    public ResponseEntity<Void> eliminar(@PathVariable Long id, HttpServletRequest httpRequest) {
        usuarioService.eliminar(id, usuario(httpRequest));
        return ResponseEntity.noContent().build();
    }

    private static Usuario usuario(HttpServletRequest request) {
        return (Usuario) request.getAttribute(AuthInterceptor.ATRIBUTO_USUARIO);
    }
}
