package com.ecochain.dto;

import com.ecochain.model.Usuario;

public record UsuarioAdminResponse(
        Long id,
        String nombre,
        String email,
        String rol,
        Boolean activo
) {

    public static UsuarioAdminResponse de(Usuario usuario) {
        return new UsuarioAdminResponse(
                usuario.getId(),
                usuario.getNombre(),
                usuario.getEmail(),
                usuario.getRol(),
                usuario.isActivo()
        );
    }
}
