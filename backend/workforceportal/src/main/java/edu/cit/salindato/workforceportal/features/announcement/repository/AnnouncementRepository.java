package edu.cit.salindato.workforceportal.features.announcement.repository;

import edu.cit.salindato.workforceportal.features.announcement.model.Announcement;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AnnouncementRepository extends MongoRepository<Announcement, String> {
    List<Announcement> findByAdminIdOrderByCreatedAtDesc(String adminId);

    List<Announcement> findAllByOrderByCreatedAtDesc();
}
