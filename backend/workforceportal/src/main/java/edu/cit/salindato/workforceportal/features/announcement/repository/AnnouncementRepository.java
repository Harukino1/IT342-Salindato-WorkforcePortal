package edu.cit.salindato.workforceportal.features.announcement.repository;

import edu.cit.salindato.workforceportal.features.announcement.model.Announcement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

import java.util.List;

public interface AnnouncementRepository extends MongoRepository<Announcement, String> {
    List<Announcement> findByAdminIdOrderByCreatedAtDesc(String adminId);

    @Query("{ 'is_deleted': false }")
    List<Announcement> findAllByOrderByCreatedAtDesc();

    @Query("{ 'is_deleted': false }")
    Page<Announcement> findAllActive(Pageable pageable);

    @Query("{ 'admin_id': ?0, 'is_deleted': false }")
    List<Announcement> findByAdminIdAndNotDeleted(String adminId);

    @Query("{ 'is_deleted': false, 'read_by': { $nin: [?0] } }")
    List<Announcement> findUnreadByUserId(String userId);

    @Query("{ 'is_deleted': false, 'read_by': { $nin: [?0] } }")
    long countUnreadByUserId(String userId);
}
