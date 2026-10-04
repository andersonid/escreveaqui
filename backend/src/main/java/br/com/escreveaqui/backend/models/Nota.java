package br.com.escreveaqui.backend.models;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "notes", indexes = {
        @Index(name = "idx_note_slug", columnList = "slug"),
        @Index(name = "idx_note_updated_at", columnList = "updatedAt")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Nota {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 255)
    private String slug;

    @Column(columnDefinition = "TEXT")
    private String content;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private OffsetDateTime updatedAt;

    @Column(nullable = true)
    private Long ttlMinutes;

    @Column(nullable = true)
    private OffsetDateTime expiresAt;

    @Column(nullable = true, length = 72)
    private String accessTokenHash;

    @Column(nullable = true, length = 45)
    private String createdClientIp;

    @Column(nullable = true, length = 45)
    private String lastClientIp;

    @Column(nullable = true, length = 100)
    private String lastAuthorName;

    @OneToMany(mappedBy = "nota", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Attachment> attachments = new ArrayList<>();

    @Version
    private Long version;

    public boolean isProtected() {
        return accessTokenHash != null && !accessTokenHash.isBlank();
    }
}