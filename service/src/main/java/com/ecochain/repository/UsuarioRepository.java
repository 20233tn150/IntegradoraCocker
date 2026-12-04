package com.ecochain.repository;

import com.ecochain.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByEmailIgnoreCase(String email);

    /** Superadmins activos distintos de un usuario (para no quedarse sin ninguno). */
    @Query("select count(u) from Usuario u "
            + "where lower(u.rol) = 'superadmin' "
            + "and (u.activo is null or u.activo = true) "
            + "and u.id <> :id")
    long contarOtrosSuperadminsActivos(@Param("id") Long id);
}
