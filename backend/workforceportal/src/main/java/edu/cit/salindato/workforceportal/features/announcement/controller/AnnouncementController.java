package edu.cit.salindato.workforceportal.features.announcement.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import edu.cit.salindato.workforceportal.features.announcement.model.Announcement;
import edu.cit.salindato.workforceportal.features.announcement.service.AnnouncementService;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {

    @Autowired
    private AnnouncementService announcementService;

    @PostMapping("/create")
    public ResponseEntity<?> createAnnouncement(
            @RequestHeader("Authorization") String token,
            @RequestBody Map<String, String> payload) {
        try {
            String parsedToken = parseBearerToken(token);
            String content = payload.get("content");
            String type = payload.get("type");
            Announcement announcement = announcementService.createAnnouncement(parsedToken, content, type);
            return ResponseEntity.ok(announcement);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @GetMapping("/all")
    public ResponseEntity<?> getAllAnnouncements(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size);
            Page<Announcement> announcements = announcementService.getAllAnnouncements(pageable);
            return ResponseEntity.ok(announcements);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }

    @GetMapping("/my-announcements")
    public ResponseEntity<?> getMyAnnouncements(@RequestHeader("Authorization") String token) {
        try {
            String parsedToken = parseBearerToken(token);
            List<Announcement> announcements = announcementService.getAnnouncementsByAdmin(parsedToken);
            return ResponseEntity.ok(announcements);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateAnnouncement(
            @RequestHeader("Authorization") String token,
            @PathVariable String id,
            @RequestBody Map<String, String> payload) {
        try {
            String parsedToken = parseBearerToken(token);
            String content = payload.get("content");
            Announcement announcement = announcementService.updateAnnouncement(parsedToken, id, content);
            return ResponseEntity.ok(announcement);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteAnnouncement(
            @RequestHeader("Authorization") String token,
            @PathVariable String id) {
        try {
            String parsedToken = parseBearerToken(token);
            announcementService.deleteAnnouncement(parsedToken, id);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Announcement deleted successfully");
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(
            @RequestHeader("Authorization") String token,
            @PathVariable String id) {
        try {
            String parsedToken = parseBearerToken(token);
            announcementService.markAsRead(parsedToken, id);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Marked as read");
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @GetMapping("/unread/count")
    public ResponseEntity<?> getUnreadCount(@RequestHeader("Authorization") String token) {
        try {
            String parsedToken = parseBearerToken(token);
            long count = announcementService.getUnreadCount(parsedToken);
            Map<String, Object> response = new HashMap<>();
            response.put("unreadCount", count);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
        }
    }

    @GetMapping("/unread/list")
    public ResponseEntity<?> getUnreadAnnouncements(@RequestHeader("Authorization") String token) {
        try {
            String parsedToken = parseBearerToken(token);
            List<Announcement> announcements = announcementService.getUnreadAnnouncements(parsedToken);
            return ResponseEntity.ok(announcements);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
        }
    }

    private String parseBearerToken(String token) {
        if (token != null && token.startsWith("Bearer ")) {
            return token.substring(7);
        }
        return token;
    }
}
