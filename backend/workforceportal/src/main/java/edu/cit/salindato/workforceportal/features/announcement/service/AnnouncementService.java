package edu.cit.salindato.workforceportal.features.announcement.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import edu.cit.salindato.workforceportal.features.announcement.model.Announcement;
import edu.cit.salindato.workforceportal.features.announcement.repository.AnnouncementRepository;
import edu.cit.salindato.workforceportal.features.auth.model.User;
import edu.cit.salindato.workforceportal.features.auth.service.AuthService;

@Service
public class AnnouncementService {

    @Autowired
    private AnnouncementRepository announcementRepository;

    @Autowired
    private AuthService authService;

    @Transactional
    public Announcement createAnnouncement(String token, String content) {
        if (content == null || content.trim().isEmpty()) {
            throw new RuntimeException("Announcement content cannot be empty");
        }

        User user = authService.getCurrentUser(token);

        // Verify user is admin or manager
        if (user.getRole() == null || (!user.getRole().equalsIgnoreCase("admin") && !user.getRole().equalsIgnoreCase("manager"))) {
            throw new RuntimeException("Only admins and managers can create announcements");
        }

        Announcement announcement = Announcement.builder()
                .adminId(user.getId())
                .content(content.trim())
                .createdAt(LocalDateTime.now())
                .build();

        return announcementRepository.save(announcement);
    }

    public List<Announcement> getAllAnnouncements() {
        return announcementRepository.findAllByOrderByCreatedAtDesc();
    }

    public List<Announcement> getAnnouncementsByAdmin(String token) {
        User user = authService.getCurrentUser(token);
        return announcementRepository.findByAdminIdOrderByCreatedAtDesc(user.getId());
    }
}


