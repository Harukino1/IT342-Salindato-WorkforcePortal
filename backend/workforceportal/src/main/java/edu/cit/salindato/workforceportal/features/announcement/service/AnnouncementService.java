package edu.cit.salindato.workforceportal.features.announcement.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import edu.cit.salindato.workforceportal.features.announcement.model.Announcement;
import edu.cit.salindato.workforceportal.features.announcement.model.AnnouncementType;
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
    public Announcement createAnnouncement(String token, String content, String type) {
        if (content == null || content.trim().isEmpty()) {
            throw new RuntimeException("Announcement content cannot be empty");
        }

        User user = authService.getCurrentUser(token);

        // Verify user is admin or manager
        if (user.getRole() == null || (!user.getRole().equalsIgnoreCase("admin") && !user.getRole().equalsIgnoreCase("manager"))) {
            throw new RuntimeException("Only admins and managers can create announcements");
        }

        AnnouncementType announcementType = AnnouncementType.INFO;
        try {
            if (type != null && !type.isEmpty()) {
                announcementType = AnnouncementType.valueOf(type.toUpperCase());
            }
        } catch (IllegalArgumentException e) {
            announcementType = AnnouncementType.INFO;
        }

        Announcement announcement = Announcement.builder()
                .adminId(user.getId())
                .content(content.trim())
                .type(announcementType)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .isDeleted(false)
                .build();

        return announcementRepository.save(announcement);
    }

    public Page<Announcement> getAllAnnouncements(Pageable pageable) {
        return announcementRepository.findAllActive(pageable);
    }

    public List<Announcement> getAnnouncementsByAdmin(String token) {
        User user = authService.getCurrentUser(token);
        return announcementRepository.findByAdminIdAndNotDeleted(user.getId());
    }

    @Transactional
    public Announcement updateAnnouncement(String token, String announcementId, String newContent) {
        if (newContent == null || newContent.trim().isEmpty()) {
            throw new RuntimeException("Announcement content cannot be empty");
        }

        User user = authService.getCurrentUser(token);

        Announcement announcement = announcementRepository.findById(announcementId)
                .orElseThrow(() -> new RuntimeException("Announcement not found"));

        // Only the creator can edit
        if (!announcement.getAdminId().equals(user.getId())) {
            throw new RuntimeException("Only the creator can edit this announcement");
        }

        if (announcement.getIsDeleted()) {
            throw new RuntimeException("Cannot edit a deleted announcement");
        }

        announcement.setContent(newContent.trim());
        announcement.setUpdatedAt(LocalDateTime.now());
        return announcementRepository.save(announcement);
    }

    @Transactional
    public void deleteAnnouncement(String token, String announcementId) {
        User user = authService.getCurrentUser(token);

        Announcement announcement = announcementRepository.findById(announcementId)
                .orElseThrow(() -> new RuntimeException("Announcement not found"));

        // Only the creator can delete
        if (!announcement.getAdminId().equals(user.getId())) {
            throw new RuntimeException("Only the creator can delete this announcement");
        }

        announcement.setIsDeleted(true);
        announcement.setDeletedAt(LocalDateTime.now());
        announcementRepository.save(announcement);
    }

    @Transactional
    public void markAsRead(String token, String announcementId) {
        User user = authService.getCurrentUser(token);

        Announcement announcement = announcementRepository.findById(announcementId)
                .orElseThrow(() -> new RuntimeException("Announcement not found"));

        if (!announcement.getReadBy().contains(user.getId())) {
            announcement.getReadBy().add(user.getId());
            announcementRepository.save(announcement);
        }
    }

    public long getUnreadCount(String token) {
        User user = authService.getCurrentUser(token);
        return announcementRepository.findUnreadByUserId(user.getId()).size();
    }

    public List<Announcement> getUnreadAnnouncements(String token) {
        User user = authService.getCurrentUser(token);
        return announcementRepository.findUnreadByUserId(user.getId());
    }
}


