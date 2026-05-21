package edu.cit.salindato.workforceportal.features.announcement.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "announcements")
public class Announcement {
	@Id
	private String id;

	// One user (admin) can create many announcements.
	@Indexed
	@Field("admin_id")
	private String adminId;

	private String content;

	@Field("created_at")
	private LocalDateTime createdAt;

	@Field("updated_at")
	private LocalDateTime updatedAt;

	// Track which users have read this announcement
	@Field("read_by")
	@Builder.Default
	private List<String> readBy = new java.util.ArrayList<>();

	// Soft delete flag
	@Field("is_deleted")
	@Builder.Default
	private Boolean isDeleted = false;

	@Field("deleted_at")
	private LocalDateTime deletedAt;

	// Announcement type (INFO, WARNING, CRITICAL)
	@Field("type")
	@Builder.Default
	private AnnouncementType type = AnnouncementType.INFO;
}
