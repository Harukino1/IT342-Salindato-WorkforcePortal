package edu.cit.salindato.workforceportal.features.leave_request.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import edu.cit.salindato.workforceportal.features.leave_request.dto.LeaveRequestPayload;
import edu.cit.salindato.workforceportal.features.leave_request.model.LeaveRequest;
import edu.cit.salindato.workforceportal.features.leave_request.service.LeaveRequestService;
import edu.cit.salindato.workforceportal.features.auth.model.User;
import edu.cit.salindato.workforceportal.features.auth.repository.UserRepository;

@RestController
@RequestMapping({"/api/leave-requests", "/api/leaves"})
public class LeaveRequestController {

    @Autowired
    private LeaveRequestService leaveRequestService;

    @Autowired
    private UserRepository userRepository;

    @PostMapping
    public ResponseEntity<?> submitLeaveRequest(
            @RequestHeader("Authorization") String token,
            @RequestBody LeaveRequestPayload payload) {
        try {
            String parsedToken = parseBearerToken(token);
            LeaveRequest request = leaveRequestService.createLeaveRequest(payload, parsedToken);
            return ResponseEntity.ok(request);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @GetMapping("")
    public ResponseEntity<?> getAllLeaveRequests(@RequestHeader("Authorization") String token) {
        try {
            String parsedToken = parseBearerToken(token);
            List<LeaveRequest> requests = leaveRequestService.getAllLeaveRequests(parsedToken);

            // Map leave requests to a lightweight response that includes employee name
            List<Map<String, Object>> out = new java.util.ArrayList<>();
            for (LeaveRequest lr : requests) {
                Map<String, Object> m = new HashMap<>();
                m.put("id", lr.getId());
                m.put("subject", lr.getSubject());
                String employeeName = lr.getUserId();
                if (lr.getUserId() != null) {
                    java.util.Optional<User> u = userRepository.findById(lr.getUserId());
                    if (u.isPresent()) {
                        employeeName = (u.get().getFirstName() == null ? "" : u.get().getFirstName()) + (u.get().getLastName() == null ? "" : " " + u.get().getLastName());
                    }
                }
                m.put("employee", employeeName);
                m.put("timestamp", lr.getCreatedAt() == null ? "" : lr.getCreatedAt().toString());
                m.put("type", lr.getLeaveType());
                m.put("totalDays", lr.getTotalDays());
                m.put("body", lr.getBody());
                m.put("status", lr.getStatus());
                out.add(m);
            }

            return ResponseEntity.ok(out);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @GetMapping({"/me"})
    public ResponseEntity<?> getMyLeaveRequests(@RequestHeader("Authorization") String token) {
        try {
            String parsedToken = parseBearerToken(token);
            List<LeaveRequest> requests = leaveRequestService.getLeaveRequestsByUser(parsedToken);
            return ResponseEntity.ok(requests);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> patchLeaveRequestStatus(
            @RequestHeader("Authorization") String token,
            @PathVariable("id") String id,
            @RequestBody Map<String, String> body) {
        try {
            String parsedToken = parseBearerToken(token);
            String status = body.get("status");
            LeaveRequest updated = leaveRequestService.updateLeaveRequestStatus(id, status, parsedToken);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    @PostMapping("/{id}/status")
    public ResponseEntity<?> postLeaveRequestStatus(
            @RequestHeader("Authorization") String token,
            @PathVariable("id") String id,
            @RequestBody Map<String, String> body) {
        try {
            String parsedToken = parseBearerToken(token);
            String status = body.get("status");
            LeaveRequest updated = leaveRequestService.updateLeaveRequestStatus(id, status, parsedToken);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            Map<String, String> error = new HashMap<>();
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error);
        }
    }

    private String parseBearerToken(String token) {
        if (token != null && token.startsWith("Bearer ")) {
            return token.substring(7);
        }
        return token;
    }
}
