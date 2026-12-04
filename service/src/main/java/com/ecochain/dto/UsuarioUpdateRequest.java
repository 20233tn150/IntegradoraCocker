package com.ecochain.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/** Campos opcionales: lo que venga en null no se modifica. */
public record UsuarioUpdateRequest(
        @Size(max = 100, message = "El nombre no puede exceder 100 caracteres")
        String nombre,

        @Email(message = "El correo no tiene un formato válido")
        @Size(max = 120, message = "El correo no puede exceder 120 caracteres")
        String email,

        String rol,

        Boolean activo,

        /** Si se envía, se restablece la contraseña y se cierran las sesiones del usuario. */
        @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres")
        String password
) {
}
