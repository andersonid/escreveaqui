package br.com.escreveaqui.backend.dtos.admin;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminNoteListItemDTO(
        UUID id,
        String slug,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        String createdClientIp,
        String lastClientIp,
        String lastAuthorName,
        Long ttlMinutes,
        OffsetDateTime expiresAt,
        boolean isProtected,
        boolean expired,
        long attachmentCount,
        long attachmentSizeBytes
) {}
